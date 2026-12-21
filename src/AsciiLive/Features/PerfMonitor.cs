using System.Diagnostics;
using System.Runtime.InteropServices;

namespace AsciiLive.Features;

/// <summary>
/// Misst CPU und Arbeitsspeicher von AsciiLive selbst und allen WebView2-Prozessen, die zu AsciiLive gehören
/// (Wallpaper und Galerie). Die Prozesse werden über ihren Elternprozess gefunden.
/// </summary>
public sealed class PerfMonitor
{
    private readonly Dictionary<int, TimeSpan> _lastCpu = new();
    private DateTime _lastAt = DateTime.MinValue;
    private readonly int _self = Environment.ProcessId;

    public sealed record Sample(double Cpu, double AppCpu, double WebCpu, long RamBytes, long AppRamBytes, long WebRamBytes, int Processes);

    /// <summary>Ein Messwert. CPU in Prozent der gesamten Rechenleistung (alle Kerne = 100 %).</summary>
    public Sample Read()
    {
        var ids = ProcessTree(_self);
        var now = DateTime.UtcNow;
        double elapsed = _lastAt == DateTime.MinValue ? 0 : (now - _lastAt).TotalMilliseconds;
        _lastAt = now;

        double appCpu = 0, webCpu = 0;
        long appRam = 0, webRam = 0;
        int count = 0;
        var seen = new HashSet<int>();
        foreach (var id in ids)
        {
            try
            {
                using var p = Process.GetProcessById(id);
                var cpu = p.TotalProcessorTime;
                long ram = p.PrivateMemorySize64;
                count++;
                seen.Add(id);
                double pct = 0;
                if (elapsed > 0 && _lastCpu.TryGetValue(id, out var last))
                    pct = Math.Max(0, (cpu - last).TotalMilliseconds / elapsed * 100.0 / Environment.ProcessorCount);
                _lastCpu[id] = cpu;
                if (id == _self) { appCpu += pct; appRam += ram; }
                else { webCpu += pct; webRam += ram; }
            }
            catch { /* Prozess inzwischen beendet oder kein Zugriff */ }
        }
        foreach (var gone in _lastCpu.Keys.Where(k => !seen.Contains(k)).ToList()) _lastCpu.Remove(gone);
        return new Sample(appCpu + webCpu, appCpu, webCpu, appRam + webRam, appRam, webRam, count);
    }

    /// <summary>Prozess und alle Nachfahren (über einen Toolhelp-Schnappschuss).</summary>
    private static List<int> ProcessTree(int root)
    {
        var parent = new Dictionary<int, int>();
        IntPtr snap = CreateToolhelp32Snapshot(TH32CS_SNAPPROCESS, 0);
        if (snap == INVALID_HANDLE_VALUE) return new List<int> { root };
        try
        {
            var e = new PROCESSENTRY32 { dwSize = (uint)Marshal.SizeOf<PROCESSENTRY32>() };
            if (Process32First(snap, ref e))
                do { parent[(int)e.th32ProcessID] = (int)e.th32ParentProcessID; } while (Process32Next(snap, ref e));
        }
        finally { CloseHandle(snap); }

        var result = new List<int> { root };
        var set = new HashSet<int> { root };
        bool added = true;
        while (added)
        {
            added = false;
            foreach (var (pid, ppid) in parent)
                if (!set.Contains(pid) && set.Contains(ppid) && pid != 0) { set.Add(pid); result.Add(pid); added = true; }
        }
        return result;
    }

    private const uint TH32CS_SNAPPROCESS = 0x2;
    private static readonly IntPtr INVALID_HANDLE_VALUE = new(-1);

    [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
    private struct PROCESSENTRY32
    {
        public uint dwSize;
        public uint cntUsage;
        public uint th32ProcessID;
        public IntPtr th32DefaultHeapID;
        public uint th32ModuleID;
        public uint cntThreads;
        public uint th32ParentProcessID;
        public int pcPriClassBase;
        public uint dwFlags;
        [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 260)] public string szExeFile;
    }

    [DllImport("kernel32.dll", SetLastError = true)]
    private static extern IntPtr CreateToolhelp32Snapshot(uint dwFlags, uint th32ProcessID);

    [DllImport("kernel32.dll", CharSet = CharSet.Unicode, EntryPoint = "Process32FirstW")]
    private static extern bool Process32First(IntPtr hSnapshot, ref PROCESSENTRY32 lppe);

    [DllImport("kernel32.dll", CharSet = CharSet.Unicode, EntryPoint = "Process32NextW")]
    private static extern bool Process32Next(IntPtr hSnapshot, ref PROCESSENTRY32 lppe);

    [DllImport("kernel32.dll")]
    private static extern bool CloseHandle(IntPtr h);
}
