using System.Diagnostics;
using System.Runtime.InteropServices;
using static AsciiLive.Desktop.NativeMethods;

namespace AsciiLive.Desktop;

/// <summary>
/// Prüft einmal pro Sekunde, auf welchen Monitoren man den Desktop gerade nicht sieht:
///  - ein Programm läuft dort im Vollbild (Spiel, Video …), oder
///  - normale Fenster verdecken den Desktop (fast) vollständig, z. B. ein maximiertes Fenster
///    oder mehrere Fenster nebeneinander.
/// Auf diesen Monitoren wird das Wallpaper pausiert – spart CPU, GPU und Akku.
/// </summary>
public sealed class DesktopVisibilityWatcher : IDisposable
{
    private static readonly HashSet<string> IgnoredClasses = new(StringComparer.OrdinalIgnoreCase)
    {
        "Progman", "WorkerW", "Shell_TrayWnd", "Shell_SecondaryTrayWnd", "NotifyIconOverflowWindow",
        "Windows.UI.Core.CoreWindow", "XamlExplorerHostIslandWindow", "TopLevelWindowForOverflowXamlIsland",
        "ForegroundStaging", "MultitaskingViewFrame", "TaskListThumbnailWnd", "Shell_InputSwitchTopLevelWindow",
    };

    private const int GridX = 32, GridY = 18;

    private readonly System.Windows.Forms.Timer _timer = new() { Interval = 1000 };
    private readonly uint _ownPid = (uint)Environment.ProcessId;
    private HashSet<string> _last = new();

    public bool PauseOnFullscreen { get; set; } = true;
    public bool PauseWhenCovered { get; set; } = true;
    public bool PauseOnBattery { get; set; } = true;

    /// <summary>Anteil der Arbeitsfläche, der verdeckt sein muss (0..1).</summary>
    public double CoverThreshold { get; set; } = 0.96;

    /// <summary>Liefert die Gerätenamen der Monitore, auf denen der Desktop nicht sichtbar ist.</summary>
    public event Action<HashSet<string>>? HiddenMonitorsChanged;

    public DesktopVisibilityWatcher()
    {
        _timer.Tick += (_, _) => Check();
    }

    public void Start() => _timer.Start();
    public void Stop() => _timer.Stop();

    public void Check()
    {
        var hidden = new HashSet<string>();
        if (PauseOnBattery && SystemInformation.PowerStatus.PowerLineStatus == PowerLineStatus.Offline)
        {
            foreach (var sc in Screen.AllScreens) hidden.Add(sc.DeviceName);
        }
        else if (PauseOnFullscreen || PauseWhenCovered)
        {
            try
            {
                var rects = CollectWindowRects();
                foreach (var screen in Screen.AllScreens)
                {
                    if (IsHidden(screen, rects)) hidden.Add(screen.DeviceName);
                }
            }
            catch (Exception ex)
            {
                Debug.WriteLine("DesktopVisibilityWatcher: " + ex.Message);
            }
        }

        if (!hidden.SetEquals(_last))
        {
            _last = hidden;
            HiddenMonitorsChanged?.Invoke(new HashSet<string>(hidden));
        }
    }

    private bool IsHidden(Screen screen, List<Rectangle> rects)
    {
        var b = screen.Bounds;
        if (PauseOnFullscreen && rects.Any(r => r.Contains(b))) return true;
        if (!PauseWhenCovered) return false;

        // Arbeitsfläche (ohne Taskleiste) in einem Raster abtasten
        var wa = screen.WorkingArea;
        var onScreen = rects.Where(r => r.IntersectsWith(wa)).ToList();
        if (onScreen.Count == 0) return false;
        int covered = 0, total = GridX * GridY;
        for (int gy = 0; gy < GridY; gy++)
        {
            int py = wa.Top + (int)((gy + 0.5) * wa.Height / GridY);
            for (int gx = 0; gx < GridX; gx++)
            {
                int px = wa.Left + (int)((gx + 0.5) * wa.Width / GridX);
                foreach (var r in onScreen)
                {
                    if (r.Contains(px, py)) { covered++; break; }
                }
            }
        }
        return covered >= total * CoverThreshold;
    }

    /// <summary>Alle sichtbaren, "echten" Top-Level-Fenster anderer Programme.</summary>
    private List<Rectangle> CollectWindowRects()
    {
        var list = new List<Rectangle>();
        var shell = GetShellWindow();
        EnumWindows((h, _) =>
        {
            if (h == shell || !IsWindowVisible(h) || IsIconic(h)) return true;

            // Fenster auf anderen virtuellen Desktops oder versteckte UWP-Fenster sind "cloaked"
            if (DwmGetWindowAttribute(h, DWMWA_CLOAKED, out int cloaked, sizeof(int)) == 0 && cloaked != 0) return true;

            GetWindowThreadProcessId(h, out var pid);
            if (pid == _ownPid) return true;

            var ex = GetStyle(h, GWL_EXSTYLE);
            if ((ex & WS_EX_TRANSPARENT) != 0) return true;                                   // Overlays (Spiele-/Discord-/GPU-Overlay)
            if ((ex & WS_EX_TOOLWINDOW) != 0 && (ex & WS_EX_APPWINDOW) == 0) return true;      // kleine Werkzeugfenster, Tooltips

            if (IgnoredClasses.Contains(GetClassName(h))) return true;

            RECT r;
            if (DwmGetWindowAttribute(h, DWMWA_EXTENDED_FRAME_BOUNDS, out r, Marshal.SizeOf<RECT>()) != 0)
                GetWindowRect(h, out r);
            if (r.Width < 50 || r.Height < 50) return true;
            list.Add(Rectangle.FromLTRB(r.Left, r.Top, r.Right, r.Bottom));
            return true;
        }, IntPtr.Zero);
        return list;
    }

    public void Dispose() => _timer.Dispose();
}
