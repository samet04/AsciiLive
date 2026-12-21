using System.Runtime.InteropServices;

namespace AsciiLive.Desktop;

/// <summary>
/// Wallpaper liegen hinter den Desktop-Symbolen und bekommen deshalb keine Mausereignisse.
/// Wie bei Wallpaper Engine und Lively wird die Mausposition darum ca. 30x pro Sekunde abgefragt
/// und an die Wallpaper weitergereicht – aber nur, wenn an dieser Stelle wirklich der Desktop zu sehen ist.
/// Kein globaler Hook: nur GetCursorPos und der Zustand der linken Maustaste.
/// </summary>
internal static class MouseTracker
{
    [DllImport("user32.dll")] private static extern bool GetCursorPos(out NativeMethods.POINT p);
    [DllImport("user32.dll")] private static extern IntPtr WindowFromPoint(NativeMethods.POINT p);
    [DllImport("user32.dll")] private static extern IntPtr GetAncestor(IntPtr hWnd, uint flags);
    [DllImport("user32.dll")] private static extern short GetAsyncKeyState(int vKey);

    private const uint GA_ROOT = 2;
    private const int VK_LBUTTON = 0x01;

    public readonly record struct State(int X, int Y, bool OverDesktop, bool Down);

    public static State Read()
    {
        if (!GetCursorPos(out var p)) return default;
        bool desktop = false;
        var hwnd = WindowFromPoint(p);
        if (hwnd != IntPtr.Zero)
        {
            var root = GetAncestor(hwnd, GA_ROOT);
            var cls = NativeMethods.GetClassName(root == IntPtr.Zero ? hwnd : root);
            desktop = cls == "Progman" || cls == "WorkerW";
        }
        bool down = desktop && (GetAsyncKeyState(VK_LBUTTON) & 0x8000) != 0;
        return new State(p.X, p.Y, desktop, down);
    }
}
