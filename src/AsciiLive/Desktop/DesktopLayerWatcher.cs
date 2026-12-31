using static AsciiLive.Desktop.NativeMethods;

namespace AsciiLive.Desktop;

/// <summary>
/// Meldet sofort, wenn Explorer an seinen Desktop-Ebenen etwas ein-, ausblendet oder umsortiert, z. B. beim Wechsel
/// des virtuellen Desktops. Ohne das würde bis zur nächsten regelmäßigen Prüfung kurz das Windows-Bild zu sehen sein.
/// Kostet praktisch nichts: Windows meldet sich nur, wenn wirklich etwas passiert.
/// </summary>
public sealed class DesktopLayerWatcher : IDisposable
{
    // Direkt danach prüfen und dann noch zweimal: Explorer sortiert erst während oder nach der Überblendung um.
    private static readonly int[] Delays = { 30, 250, 700 };

    private readonly System.Windows.Forms.Timer _timer = new();
    private readonly WinEventProc _proc; // Referenz halten, sonst räumt der GC den Rückruf weg
    private IntPtr _layers, _foreground;
    private uint _explorer;
    private int _step = -1;

    /// <summary>Jetzt nachsehen, ob die Wallpaper noch zu sehen sind.</summary>
    public event Action? Changed;

    public DesktopLayerWatcher()
    {
        _proc = OnEvent;
        _timer.Tick += (_, _) =>
        {
            _step++;
            if (_step < Delays.Length) _timer.Interval = Delays[_step] - Delays[_step - 1];
            else { _timer.Stop(); _step = -1; }
            Changed?.Invoke();
        };
    }

    /// <summary>An das laufende Explorer anhängen. Nach einem Neustart von Explorer einfach erneut aufrufen.</summary>
    public void Start()
    {
        var progman = FindWindow("Progman", null);
        if (progman == IntPtr.Zero) return;
        GetWindowThreadProcessId(progman, out var pid);
        if (pid == _explorer && _layers != IntPtr.Zero) return;
        Unhook();
        _explorer = pid;
        _layers = SetWinEventHook(EVENT_OBJECT_SHOW, EVENT_OBJECT_REORDER, IntPtr.Zero, _proc, pid, 0, WINEVENT_OUTOFCONTEXT);
        // Beim Wechsel des virtuellen Desktops bekommt immer ein anderes Fenster den Fokus.
        _foreground = SetWinEventHook(EVENT_SYSTEM_FOREGROUND, EVENT_SYSTEM_FOREGROUND, IntPtr.Zero, _proc, 0, 0, WINEVENT_OUTOFCONTEXT | WINEVENT_SKIPOWNPROCESS);
        if (_layers == IntPtr.Zero) Features.Support.Error("Desktop layers can't be watched, falling back to the regular check");
    }

    private void OnEvent(IntPtr hook, uint evt, IntPtr hWnd, int idObject, int idChild, uint thread, uint time)
    {
        if (idObject != 0 || idChild != 0) // 0 = das Fenster selbst; Umsortieren der Unterfenster meldet den Client-Bereich (-4)
            if (evt != EVENT_OBJECT_REORDER) return;
        if (evt != EVENT_SYSTEM_FOREGROUND && !IsLayer(hWnd)) return;
        if (_step == 0) return; // steht ohnehin gleich an
        _step = 0;
        _timer.Stop();
        _timer.Interval = Delays[0];
        _timer.Start();
    }

    private static bool IsLayer(IntPtr h) => GetClassName(h) is "Progman" or "WorkerW" or "SHELLDLL_DefView" or "#32769"; // #32769 = Desktop

    private void Unhook()
    {
        if (_layers != IntPtr.Zero) UnhookWinEvent(_layers);
        if (_foreground != IntPtr.Zero) UnhookWinEvent(_foreground);
        _layers = _foreground = IntPtr.Zero;
    }

    public void Dispose()
    {
        Unhook();
        _timer.Dispose();
    }
}
