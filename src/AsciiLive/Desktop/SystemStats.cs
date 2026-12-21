using System.Globalization;
using System.Runtime.InteropServices;

namespace AsciiLive.Desktop;

/// <summary>
/// CPU-Auslastung, Arbeitsspeicher, Systemlaufwerk und Akku für die Systemmonitor-Kachel.
/// Nur Win32-Abfragen (GetSystemTimes, GlobalMemoryStatusEx), kein Leistungsindikator, keine Zusatzpakete.
/// </summary>
internal sealed class SystemStats
{
    [StructLayout(LayoutKind.Sequential)]
    private struct FILETIME { public uint Low, High; public ulong Value => ((ulong)High << 32) | Low; }

    [StructLayout(LayoutKind.Sequential)]
    private struct MEMORYSTATUSEX
    {
        public uint dwLength, dwMemoryLoad;
        public ulong ullTotalPhys, ullAvailPhys, ullTotalPageFile, ullAvailPageFile, ullTotalVirtual, ullAvailVirtual, ullAvailExtendedVirtual;
    }

    [DllImport("kernel32.dll")] private static extern bool GetSystemTimes(out FILETIME idle, out FILETIME kernel, out FILETIME user);
    [DllImport("kernel32.dll")] private static extern bool GlobalMemoryStatusEx(ref MEMORYSTATUSEX m);

    private ulong _idle, _total;

    /// <summary>Werte als JSON-Nachricht {"type":"system", ...}</summary>
    public string ReadJson()
    {
        var ci = CultureInfo.InvariantCulture;
        // CPU: Anteil der Zeit, die seit der letzten Abfrage nicht im Leerlauf war
        double cpu = 0;
        if (GetSystemTimes(out var i, out var k, out var u))
        {
            ulong idle = i.Value, total = k.Value + u.Value; // Kernelzeit enthält die Leerlaufzeit
            if (_total > 0 && total > _total) cpu = 1.0 - (double)(idle - _idle) / (total - _total);
            _idle = idle; _total = total;
        }
        var m = new MEMORYSTATUSEX { dwLength = (uint)Marshal.SizeOf<MEMORYSTATUSEX>() };
        double ramTotal = 0, ramUsed = 0;
        if (GlobalMemoryStatusEx(ref m)) { ramTotal = m.ullTotalPhys / 1073741824.0; ramUsed = (m.ullTotalPhys - m.ullAvailPhys) / 1073741824.0; }
        string disk = "null", diskFree = "null";
        try
        {
            var d = new DriveInfo(Path.GetPathRoot(Environment.SystemDirectory) ?? "C:\\");
            if (d.IsReady && d.TotalSize > 0)
            {
                disk = (1.0 - (double)d.AvailableFreeSpace / d.TotalSize).ToString("0.###", ci);
                diskFree = (d.AvailableFreeSpace / 1073741824.0).ToString("0", ci);
            }
        }
        catch { /* Laufwerk nicht lesbar */ }
        var p = SystemInformation.PowerStatus;
        bool hasBattery = !p.BatteryChargeStatus.HasFlag(BatteryChargeStatus.NoSystemBattery) && p.BatteryLifePercent <= 1f;
        string battery = hasBattery ? p.BatteryLifePercent.ToString("0.##", ci) : "null";
        bool charging = hasBattery && (p.BatteryChargeStatus.HasFlag(BatteryChargeStatus.Charging) || p.PowerLineStatus == PowerLineStatus.Online);
        return "{\"type\":\"system\"" +
               ",\"cpu\":" + Math.Clamp(cpu, 0, 1).ToString("0.###", ci) +
               ",\"ram\":" + (ramTotal > 0 ? ramUsed / ramTotal : 0).ToString("0.###", ci) +
               ",\"ramUsed\":" + ramUsed.ToString("0.0", ci) +
               ",\"ramTotal\":" + ramTotal.ToString("0.0", ci) +
               ",\"disk\":" + disk + ",\"diskFree\":" + diskFree +
               ",\"battery\":" + battery + ",\"charging\":" + (charging ? "true" : "false") + "}";
    }
}
