using System.Runtime.InteropServices;

namespace AsciiLive.Desktop;

/// <summary>
/// Liest das Mausrad für Wallpaper mit "wheel": true. Das Rad hat keinen abfragbaren Zustand wie die Maustaste, deshalb Raw Input:
/// Windows schickt die Meldungen an ein unsichtbares Fenster dieser App. Kein globaler Hook, andere Programme bekommen ihr Mausrad unverändert.
/// Angemeldet ist es nur, solange der Mauszeiger über dem Desktop steht, denn Raw Input meldet auch jede Mausbewegung.
/// </summary>
internal sealed class WheelListener : NativeWindow, IDisposable
{
    [StructLayout(LayoutKind.Sequential)]
    private struct RAWINPUTDEVICE { public ushort UsagePage, Usage; public uint Flags; public IntPtr Target; }

    [DllImport("user32.dll", SetLastError = true)]
    private static extern bool RegisterRawInputDevices([In] RAWINPUTDEVICE[] devices, uint count, uint size);
    [DllImport("user32.dll")]
    private static extern uint GetRawInputData(IntPtr rawInput, uint command, byte[]? data, ref uint size, uint headerSize);

    private const int WM_INPUT = 0x00FF;
    private const uint RID_INPUT = 0x10000003, RIDEV_REMOVE = 0x1, RIDEV_INPUTSINK = 0x100;
    private const ushort RI_MOUSE_WHEEL = 0x0400;
    private static readonly IntPtr MessageOnly = new(-3);
    private static readonly uint HeaderSize = (uint)(8 + 2 * IntPtr.Size);

    private readonly byte[] _buffer = new byte[128];
    private int _delta;
    private bool _on, _failed;

    /// <summary>An- oder abmelden. Mehrfach derselbe Wert kostet nichts.</summary>
    public void Listen(bool on)
    {
        if (on == _on || (on && _failed)) return;
        if (on && Handle == IntPtr.Zero) CreateHandle(new CreateParams { Parent = MessageOnly });
        var device = new RAWINPUTDEVICE { UsagePage = 1, Usage = 2, Flags = on ? RIDEV_INPUTSINK : RIDEV_REMOVE, Target = on ? Handle : IntPtr.Zero };
        bool ok = RegisterRawInputDevices(new[] { device }, 1, (uint)Marshal.SizeOf<RAWINPUTDEVICE>());
        if (on && !ok) { _failed = true; Features.Support.Error("Mouse wheel can't be read, error " + Marshal.GetLastWin32Error()); return; }
        _on = on;
        _delta = 0;
    }

    /// <summary>Bewegung seit dem letzten Aufruf: 120 je Raste, positiv = nach oben gedreht.</summary>
    public int Take() { int d = _delta; _delta = 0; return d; }

    protected override void WndProc(ref Message m)
    {
        if (m.Msg == WM_INPUT && _on)
        {
            uint size = (uint)_buffer.Length;
            uint read = GetRawInputData(m.LParam, RID_INPUT, _buffer, ref size, HeaderSize);
            int mouse = (int)HeaderSize; // dahinter RAWMOUSE: usFlags (2), Lücke (2), usButtonFlags (2), usButtonData (2)
            if (read != uint.MaxValue && read >= mouse + 8 && BitConverter.ToUInt32(_buffer, 0) == 0 && (BitConverter.ToUInt16(_buffer, mouse + 4) & RI_MOUSE_WHEEL) != 0)
                _delta = Math.Clamp(_delta + BitConverter.ToInt16(_buffer, mouse + 6), -12000, 12000);
        }
        base.WndProc(ref m); // Windows räumt die Meldung auf
    }

    public void Dispose()
    {
        Listen(false);
        if (Handle != IntPtr.Zero) DestroyHandle();
    }
}
