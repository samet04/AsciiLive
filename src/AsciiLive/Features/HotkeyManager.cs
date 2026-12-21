using System.Runtime.InteropServices;

namespace AsciiLive.Features;

/// <summary>
/// Systemweite Tastenkürzel über RegisterHotKey. Ein unsichtbares Nachrichtenfenster empfängt WM_HOTKEY.
/// Kombinationen werden als Text gespeichert, z. B. "Ctrl+Alt+Right" (Tastennamen wie in <see cref="Keys"/>).
/// </summary>
public sealed class HotkeyManager : NativeWindow, IDisposable
{
    private const int WM_HOTKEY = 0x0312;
    private const uint MOD_ALT = 0x1, MOD_CONTROL = 0x2, MOD_SHIFT = 0x4, MOD_WIN = 0x8, MOD_NOREPEAT = 0x4000;

    [DllImport("user32.dll", SetLastError = true)]
    private static extern bool RegisterHotKey(IntPtr hWnd, int id, uint fsModifiers, uint vk);

    [DllImport("user32.dll", SetLastError = true)]
    private static extern bool UnregisterHotKey(IntPtr hWnd, int id);

    private readonly Dictionary<int, string> _actions = new();
    private int _nextId = 1;

    /// <summary>Wird mit dem Namen der Aktion ausgelöst (z. B. "next").</summary>
    public event Action<string>? Pressed;

    /// <summary>Ergebnis der letzten Registrierung: Aktion → true (aktiv) / false (von einem anderen Programm belegt oder ungültig).</summary>
    public Dictionary<string, bool> Status { get; } = new();

    public HotkeyManager()
    {
        // Nur-Nachrichten-Fenster (HWND_MESSAGE)
        CreateHandle(new CreateParams { Parent = new IntPtr(-3), Caption = "AsciiLive.Hotkeys" });
    }

    /// <summary>Alle Kürzel neu registrieren.</summary>
    public void Apply(IReadOnlyDictionary<string, string> map, bool enabled)
    {
        Clear();
        Status.Clear();
        if (!enabled) return;
        foreach (var (action, combo) in map)
        {
            if (string.IsNullOrWhiteSpace(combo)) continue;
            if (!TryParse(combo, out var mods, out var vk)) { Status[action] = false; continue; }
            int id = _nextId++;
            bool ok = RegisterHotKey(Handle, id, mods | MOD_NOREPEAT, vk);
            Status[action] = ok;
            if (ok) _actions[id] = action;
        }
    }

    private void Clear()
    {
        foreach (var id in _actions.Keys) UnregisterHotKey(Handle, id);
        _actions.Clear();
    }

    /// <summary>"Ctrl+Alt+Right" → Modifizierer + virtueller Tastencode. Mindestens ein Modifizierer ist Pflicht.</summary>
    public static bool TryParse(string combo, out uint mods, out uint vk)
    {
        mods = 0; vk = 0;
        foreach (var raw in combo.Split('+', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries))
        {
            switch (raw.ToLowerInvariant())
            {
                case "ctrl": case "control": case "strg": mods |= MOD_CONTROL; break;
                case "alt": mods |= MOD_ALT; break;
                case "shift": mods |= MOD_SHIFT; break;
                case "win": case "meta": mods |= MOD_WIN; break;
                default:
                    if (vk != 0 || !Enum.TryParse<Keys>(raw, ignoreCase: true, out var key)) return false;
                    vk = (uint)(key & Keys.KeyCode);
                    break;
            }
        }
        return vk != 0 && mods != 0;
    }

    protected override void WndProc(ref Message m)
    {
        if (m.Msg == WM_HOTKEY && _actions.TryGetValue(m.WParam.ToInt32(), out var action))
        {
            Pressed?.Invoke(action);
            return;
        }
        base.WndProc(ref m);
    }

    public void Dispose()
    {
        Clear();
        DestroyHandle();
    }
}
