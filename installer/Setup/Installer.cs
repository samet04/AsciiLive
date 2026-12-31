using System;
using System.Diagnostics;
using System.IO;
using System.IO.Compression;
using System.Linq;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;
using Microsoft.Win32;

namespace AsciiLiveSetup
{
    /// <summary>Installation und Deinstallation (pro Benutzer, ohne Adminrechte).</summary>
    internal sealed class Installer
    {
        public const string AppName = "AsciiLive";
        public const string ExeName = "AsciiLive.exe";
        public const string UninstallerName = "Uninstall.exe";
        private const string UninstallKey = @"Software\Microsoft\Windows\CurrentVersion\Uninstall\AsciiLive";
        private const string RunKey = @"Software\Microsoft\Windows\CurrentVersion\Run";
        private const string OldInnoKey = @"Software\Microsoft\Windows\CurrentVersion\Uninstall\{6B0F3C1E-4A57-4C8E-9C2D-AC11E5A1B0F7}_is1";
        private const string MetaEntry = "_setup.json";

        public string ExePath { get; private set; }
        public long ZipStart { get; private set; }
        public bool HasPayload => ZipStart > 0;
        public string Version { get; private set; } = "";
        public long PayloadBytes { get; private set; }

        public string InstallDir { get; set; }
        public bool DesktopShortcut { get; set; }
        public bool Autostart { get; set; } = true;
        public bool IsUpdate { get; }

        /// <summary>Fortschritt 0..1 und kurzer Text (z. B. Dateiname).</summary>
        public event Action<double, string> Progress;

        public Installer(string exePath)
        {
            ExePath = exePath;
            ZipStart = Payload.FindZip(exePath);
            InstallDir = ReadInstalledDir() ?? DefaultDir;
            IsUpdate = File.Exists(Path.Combine(InstallDir, ExeName));
            if (IsUpdate)
            {
                Autostart = RunValueExists();
                DesktopShortcut = File.Exists(DesktopLink);
            }
            if (HasPayload) ReadMeta();
        }

        /// <summary>Update: die App-Dateien aus dem geladenen Installer nehmen statt aus dieser .exe.</summary>
        public void UsePackage(string file, string expectedVersion)
        {
            long start = Payload.FindZip(file);
            if (start <= 0) throw new InvalidDataException(S.Get("errCheck"));
            ExePath = file;
            ZipStart = start;
            ReadMeta();
            if (Version != expectedVersion) throw new InvalidDataException(S.Get("errCheck"));
        }

        public static string DefaultDir =>
            Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Programs", AppName);

        private static string StartMenuLink =>
            Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.Programs), AppName + ".lnk");

        private static string DesktopLink =>
            Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory), AppName + ".lnk");

        private static string DataDir =>
            Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData), AppName);

        /// <summary>Zwischenspeicher des Browser-Teils (WebView2). Liegt getrennt von den Einstellungen und enthält nichts Eigenes.</summary>
        private static string CacheDir =>
            Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), AppName);

        /// <summary>Eigene und Community-Wallpaper.</summary>
        private static string DocumentsDir =>
            Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.MyDocuments), AppName);

        /// <summary>Ordner einer vorhandenen Installation (eigene oder alte Inno-Setup-Version).</summary>
        public static string ReadInstalledDir()
        {
            foreach (var k in new[] { UninstallKey, OldInnoKey })
            {
                using (var key = Registry.CurrentUser.OpenSubKey(k))
                {
                    var dir = key?.GetValue("InstallLocation") as string;
                    if (!string.IsNullOrEmpty(dir)) return dir.TrimEnd('\\');
                }
            }
            return null;
        }

        private void ReadMeta()
        {
            using (var zs = Payload.OpenZip(ExePath, ZipStart))
            using (var zip = new ZipArchive(zs, ZipArchiveMode.Read))
            {
                var meta = zip.GetEntry(MetaEntry);
                if (meta != null)
                    using (var r = new StreamReader(meta.Open(), Encoding.UTF8))
                    {
                        var json = r.ReadToEnd();
                        var m = System.Text.RegularExpressions.Regex.Match(json, "\"version\"\\s*:\\s*\"([^\"]+)\"");
                        if (m.Success) Version = m.Groups[1].Value;
                    }
                PayloadBytes = zip.Entries.Where(e => e.FullName != MetaEntry).Sum(e => e.Length);
            }
        }

        // ================================================================== Installieren

        public void Install()
        {
            var dir = InstallDir;
            Report(0, S.Get("stopping"));
            StopApp();

            Directory.CreateDirectory(dir);
            // mitgelieferte Wallpaper und Oberfläche vollständig ersetzen (entfernt alte Dateien)
            foreach (var sub in new[] { "ui", "wallpapers" })
            {
                var p = Path.Combine(dir, sub);
                DeleteWithRetry(p);
            }

            using (var zs = Payload.OpenZip(ExePath, ZipStart))
            using (var zip = new ZipArchive(zs, ZipArchiveMode.Read))
            {
                var entries = zip.Entries.Where(e => e.FullName != MetaEntry).ToList();
                long total = Math.Max(1, entries.Sum(e => e.Length)), done = 0;
                var root = Path.GetFullPath(dir) + Path.DirectorySeparatorChar;
                var buf = new byte[1 << 16];
                foreach (var e in entries)
                {
                    var target = Path.GetFullPath(Path.Combine(dir, e.FullName.Replace('/', Path.DirectorySeparatorChar)));
                    if (!target.StartsWith(root, StringComparison.OrdinalIgnoreCase)) continue; // Schutz vor "../"
                    if (e.FullName.EndsWith("/")) { Directory.CreateDirectory(target); continue; }
                    Directory.CreateDirectory(Path.GetDirectoryName(target));
                    using (var src = e.Open())
                    using (var dst = WriteWithRetry(target))
                    {
                        int n;
                        while ((n = src.Read(buf, 0, buf.Length)) > 0)
                        {
                            dst.Write(buf, 0, n);
                            done += n;
                            Report(0.02 + 0.9 * done / total, e.Name);
                        }
                    }
                }
            }

            Report(0.94, S.Get("finishing"));
            Payload.CopyStub(ExePath, ZipStart, Path.Combine(dir, UninstallerName));
            var exe = Path.Combine(dir, ExeName);
            CreateShortcut(StartMenuLink, exe, dir);
            if (DesktopShortcut) CreateShortcut(DesktopLink, exe, dir);
            else TryDelete(DesktopLink);

            using (var run = Registry.CurrentUser.CreateSubKey(RunKey))
            {
                if (Autostart) run.SetValue(AppName, "\"" + exe + "\" --tray");
                else if (run.GetValue(AppName) != null) run.DeleteValue(AppName);
            }

            using (var key = Registry.CurrentUser.CreateSubKey(UninstallKey))
            {
                key.SetValue("DisplayName", AppName);
                key.SetValue("DisplayVersion", Version);
                key.SetValue("Publisher", "samet04");
                key.SetValue("DisplayIcon", exe + ",0");
                key.SetValue("InstallLocation", dir);
                key.SetValue("UninstallString", "\"" + Path.Combine(dir, UninstallerName) + "\"");
                key.SetValue("QuietUninstallString", "\"" + Path.Combine(dir, UninstallerName) + "\" /S");
                key.SetValue("URLInfoAbout", "https://github.com/samet04/AsciiLive");
                key.SetValue("HelpLink", "https://github.com/samet04/AsciiLive/issues");
                key.SetValue("NoModify", 1, RegistryValueKind.DWord);
                key.SetValue("NoRepair", 1, RegistryValueKind.DWord);
                key.SetValue("EstimatedSize", (int)(DirSize(dir) / 1024), RegistryValueKind.DWord);
                key.SetValue("InstallDate", DateTime.Now.ToString("yyyyMMdd"));
            }

            CleanupOldInno(dir);
            Report(1, "");
        }

        /// <summary>Kurz nach dem Beenden der App können noch Dateien geöffnet sein.</summary>
        private static void DeleteWithRetry(string dir)
        {
            for (int i = 0; Directory.Exists(dir); i++)
            {
                try { Directory.Delete(dir, true); return; }
                catch (IOException) when (i < 20) { Thread.Sleep(250); }
                catch (UnauthorizedAccessException) when (i < 20) { Thread.Sleep(250); }
            }
        }

        private static FileStream WriteWithRetry(string path)
        {
            for (int i = 0; ; i++)
            {
                try { return File.Create(path); }
                catch (IOException) when (i < 20) { Thread.Sleep(250); } // Datei wird evtl. noch freigegeben
                catch (UnauthorizedAccessException) when (i < 20) { Thread.Sleep(250); }
            }
        }

        /// <summary>Reste der früheren Inno-Setup-Version entfernen.</summary>
        private static void CleanupOldInno(string dir)
        {
            try { Registry.CurrentUser.DeleteSubKeyTree(OldInnoKey, false); } catch { }
            foreach (var f in new[] { "unins000.exe", "unins000.dat", "unins000.msg" }) TryDelete(Path.Combine(dir, f));
        }

        public void Launch(string arguments = "")
        {
            var exe = Path.Combine(InstallDir, ExeName);
            if (File.Exists(exe)) Process.Start(new ProcessStartInfo(exe, arguments) { UseShellExecute = true, WorkingDirectory = InstallDir });
        }

        // ================================================================== Deinstallieren

        public void Uninstall(bool removeData)
        {
            var dir = ReadInstalledDir() ?? Path.GetDirectoryName(ExePath);
            Report(0.05, S.Get("stopping"));
            StopApp();
            Report(0.3, "");

            TryDelete(StartMenuLink);
            TryDelete(DesktopLink);
            using (var run = Registry.CurrentUser.OpenSubKey(RunKey, true))
                if (run?.GetValue(AppName) != null) run.DeleteValue(AppName);
            try // Bildschirmschoner abmelden, falls er auf diesen Ordner zeigt
            {
                using (var desk = Registry.CurrentUser.OpenSubKey(@"Control Panel\Desktop", true))
                    if (desk?.GetValue("SCRNSAVE.EXE") is string scr && string.Equals(Path.GetFileName(scr), "AsciiLive.scr", StringComparison.OrdinalIgnoreCase)) desk.DeleteValue("SCRNSAVE.EXE");
            }
            catch { }
            try { Registry.CurrentUser.DeleteSubKeyTree(UninstallKey, false); } catch { }
            try { Registry.CurrentUser.DeleteSubKeyTree(OldInnoKey, false); } catch { }
            Report(0.5, "");

            // alles außer diesem Deinstaller löschen; der Rest folgt nach dem Beenden
            var self = Path.GetFullPath(ExePath);
            if (Directory.Exists(dir) && LooksLikeAppDir(dir))
            {
                foreach (var f in Directory.GetFiles(dir))
                    if (!string.Equals(Path.GetFullPath(f), self, StringComparison.OrdinalIgnoreCase)) TryDelete(f);
                foreach (var d in Directory.GetDirectories(dir))
                    try { Directory.Delete(d, true); } catch { }
            }
            Report(0.8, "");
            RemoveLeftovers(removeData);
            Report(1, "");
        }

        /// <summary>
        /// Was AsciiLive außerhalb seines Ordners angelegt hat. Zwischenspeicher und Protokolle verschwinden immer. Einstellungen und eigene
        /// Wallpaper bleiben für eine spätere Installation, außer der Nutzer möchte auch sie loswerden.
        /// </summary>
        private static void RemoveLeftovers(bool removeData)
        {
            // Die Browser-Prozesse beenden sich erst kurz nach der App und halten so lange Dateien offen
            DeletePatiently(CacheDir);
            DeletePatiently(Path.Combine(Path.GetTempPath(), "AsciiLive-Update"));
            TryDelete(Path.Combine(Path.GetTempPath(), "AsciiLiveSetup.log"));

            if (removeData) DeletePatiently(DataDir);
            else
            {
                DeletePatiently(Path.Combine(DataDir, "logs"));
                foreach (var f in new[] { "error.log", "settings.json.tmp" }) TryDelete(Path.Combine(DataDir, f));
            }

            // In den Dokumenten liegen auch eine Kopie der Engine und eine Anleitung, die AsciiLive selbst angelegt hat
            var user = Path.Combine(DocumentsDir, "wallpapers");
            var community = Path.Combine(DocumentsDir, "community");
            if (removeData)
                foreach (var root in new[] { user, community })
                    foreach (var d in Subfolders(root))
                        if (!IsOurs(d)) Recycle(d); // Selbstgemachtes in den Papierkorb, nicht unwiderruflich weg
            if (!Subfolders(user).Any(d => !IsOurs(d)))
            {
                foreach (var d in Subfolders(user)) DeletePatiently(d);
                TryDelete(Path.Combine(user, "README.txt"));
            }
            foreach (var d in Subfolders(community)) if (IsOurs(d)) DeletePatiently(d); // abgebrochene Downloads
            foreach (var d in new[] { user, community, DocumentsDir, DataDir }) RemoveIfEmpty(d);
        }

        /// <summary>"_shared" und "_name-…" (halbe Downloads) stammen von AsciiLive, alle anderen Ordner sind Wallpaper.</summary>
        private static bool IsOurs(string dir) => Path.GetFileName(dir).StartsWith("_", StringComparison.Ordinal);

        private static string[] Subfolders(string dir)
        {
            try { return Directory.Exists(dir) ? Directory.GetDirectories(dir) : new string[0]; } catch { return new string[0]; }
        }

        private static void RemoveIfEmpty(string dir)
        {
            try { if (Directory.Exists(dir) && !Directory.EnumerateFileSystemEntries(dir).Any()) Directory.Delete(dir); } catch { }
        }

        /// <summary>Bis zu zehn Sekunden lang versuchen. Was dann noch offen ist, bleibt liegen, die Deinstallation geht trotzdem weiter.</summary>
        private static void DeletePatiently(string dir)
        {
            for (int i = 0; i < 40 && Directory.Exists(dir); i++)
            {
                if (IsLink(dir)) return; // auf einen anderen Ordner umgeleitet: dort nichts anfassen
                try { Directory.Delete(dir, true); return; }
                catch (DirectoryNotFoundException) { return; }
                catch { Thread.Sleep(250); }
            }
        }

        private static bool IsLink(string dir)
        {
            try { return (File.GetAttributes(dir) & FileAttributes.ReparsePoint) != 0; } catch { return true; }
        }

        private static void Recycle(string dir)
        {
            var op = new SHFILEOPSTRUCT { wFunc = 3 /* FO_DELETE */, pFrom = dir + "\0\0", fFlags = 0x0040 | 0x0010 | 0x0004 | 0x0400 /* ALLOWUNDO, NOCONFIRMATION, SILENT, NOERRORUI */ };
            try { SHFileOperation(ref op); } catch { }
        }

        [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
        private struct SHFILEOPSTRUCT
        {
            public IntPtr hwnd;
            public uint wFunc;
            public string pFrom, pTo;
            public ushort fFlags;
            [MarshalAs(UnmanagedType.Bool)] public bool fAnyOperationsAborted;
            public IntPtr hNameMappings;
            public string lpszProgressTitle;
        }

        [DllImport("shell32.dll", CharSet = CharSet.Unicode)]
        private static extern int SHFileOperation(ref SHFILEOPSTRUCT op);

        /// <summary>Nach dem Schließen den Ordner samt Deinstaller entfernen (eine laufende .exe kann sich nicht selbst löschen).</summary>
        public void ScheduleSelfDelete()
        {
            var dir = Path.GetDirectoryName(ExePath);
            if (!LooksLikeAppDir(dir)) return;
            // Die Pfade kommen als Umgebungsvariablen: So deutet cmd nichts darin um, auch kein % in einem Ordnernamen.
            // Mehrere Anläufe, weil der Deinstaller und der Browser-Teil erst einen Moment später ganz beendet sind.
            // Ist der Ordner weg, ist Schluss: Eine gleich danach neu gestartete Installation bleibt unangetastet.
            const string again = "if exist \"%AL_DIR%\" (ping 127.0.0.1 -n 2 > nul & rmdir /s /q \"%AL_CACHE%\" 2> nul & del /f /q \"%AL_EXE%\" 2> nul & rmdir /s /q \"%AL_DIR%\" 2> nul)";
            try
            {
                var info = new ProcessStartInfo(Path.Combine(Environment.SystemDirectory, "cmd.exe"), "/d /v:off /c " + string.Join(" & ", Enumerable.Repeat(again, 5)))
                {
                    CreateNoWindow = true,
                    UseShellExecute = false,
                    WindowStyle = ProcessWindowStyle.Hidden,
                    WorkingDirectory = Path.GetTempPath(),
                };
                info.EnvironmentVariables["AL_EXE"] = ExePath;
                info.EnvironmentVariables["AL_DIR"] = dir;
                info.EnvironmentVariables["AL_CACHE"] = CacheDir;
                Process.Start(info);
            }
            catch { }
        }

        /// <summary>Sicherheitsnetz: nur Ordner anfassen, die nach einer AsciiLive-Installation aussehen.</summary>
        private static bool LooksLikeAppDir(string dir) =>
            !string.IsNullOrEmpty(dir) && Directory.Exists(dir) &&
            (File.Exists(Path.Combine(dir, ExeName)) || File.Exists(Path.Combine(dir, UninstallerName))) &&
            Path.GetFileName(dir.TrimEnd('\\')).IndexOf(AppName, StringComparison.OrdinalIgnoreCase) >= 0;

        // ================================================================== Hilfen

        /// <summary>Laufendes AsciiLive bitten, sich zu beenden (setzt das Desktop-Hintergrundbild sauber zurück), sonst beenden.</summary>
        public static void StopApp()
        {
            var running = Process.GetProcessesByName("AsciiLive");
            if (running.Length == 0) return;
            try
            {
                using (var ev = EventWaitHandle.OpenExisting("AsciiLive.Exit")) ev.Set();
            }
            catch { /* ältere Version ohne Beenden-Signal */ }
            var until = DateTime.UtcNow.AddSeconds(6);
            while (DateTime.UtcNow < until && Process.GetProcessesByName("AsciiLive").Length > 0) Thread.Sleep(200);
            foreach (var p in Process.GetProcessesByName("AsciiLive"))
            {
                try { p.Kill(); p.WaitForExit(3000); } catch { }
            }
            RefreshWallpaper();
            Thread.Sleep(300);
        }

        [DllImport("user32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
        private static extern bool SystemParametersInfo(uint action, uint param, StringBuilder vparam, uint winIni);

        /// <summary>Normales Hintergrundbild neu zeichnen lassen (falls AsciiLive hart beendet wurde).</summary>
        private static void RefreshWallpaper()
        {
            try
            {
                var sb = new StringBuilder(520);
                SystemParametersInfo(0x0073 /* SPI_GETDESKWALLPAPER */, (uint)sb.Capacity, sb, 0);
                SystemParametersInfo(0x0014 /* SPI_SETDESKWALLPAPER */, 0, sb, 0x02 /* SPIF_SENDCHANGE */);
            }
            catch { }
        }

        public static bool WebView2Installed()
        {
            const string guid = "{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}";
            string[] paths =
            {
                @"SOFTWARE\WOW6432Node\Microsoft\EdgeUpdate\Clients\" + guid,
                @"SOFTWARE\Microsoft\EdgeUpdate\Clients\" + guid,
            };
            foreach (var p in paths)
            {
                if (Ok(Registry.LocalMachine, p) || Ok(Registry.CurrentUser, p)) return true;
            }
            return false;

            bool Ok(RegistryKey root, string path)
            {
                try
                {
                    using (var k = root.OpenSubKey(path))
                    {
                        var v = k?.GetValue("pv") as string;
                        return !string.IsNullOrEmpty(v) && v != "0.0.0.0";
                    }
                }
                catch { return false; }
            }
        }

        private static void CreateShortcut(string link, string target, string workDir)
        {
            try { ShellLink.Create(link, target, workDir, "AsciiLive – live ASCII wallpapers"); }
            catch { /* Verknüpfung ist kein Muss */ }
        }

        private static bool RunValueExists()
        {
            using (var k = Registry.CurrentUser.OpenSubKey(RunKey)) return k?.GetValue(AppName) != null;
        }

        private static long DirSize(string dir)
        {
            try { return new DirectoryInfo(dir).EnumerateFiles("*", SearchOption.AllDirectories).Sum(f => f.Length); }
            catch { return 0; }
        }

        private static void TryDelete(string path)
        {
            try { if (File.Exists(path)) File.Delete(path); } catch { }
        }

        private void Report(double p, string text) => Progress?.Invoke(Math.Max(0, Math.Min(1, p)), text);
    }

    /// <summary>.lnk-Verknüpfung über die Shell-Schnittstelle IShellLink anlegen.</summary>
    internal static class ShellLink
    {
        [ComImport, Guid("00021401-0000-0000-C000-000000000046")]
        private class CShellLink { }

        [ComImport, InterfaceType(ComInterfaceType.InterfaceIsIUnknown), Guid("000214F9-0000-0000-C000-000000000046")]
        private interface IShellLinkW
        {
            void GetPath([Out, MarshalAs(UnmanagedType.LPWStr)] StringBuilder pszFile, int cch, IntPtr pfd, int fFlags);
            void GetIDList(out IntPtr ppidl);
            void SetIDList(IntPtr pidl);
            void GetDescription([Out, MarshalAs(UnmanagedType.LPWStr)] StringBuilder pszName, int cch);
            void SetDescription([MarshalAs(UnmanagedType.LPWStr)] string pszName);
            void GetWorkingDirectory([Out, MarshalAs(UnmanagedType.LPWStr)] StringBuilder pszDir, int cch);
            void SetWorkingDirectory([MarshalAs(UnmanagedType.LPWStr)] string pszDir);
            void GetArguments([Out, MarshalAs(UnmanagedType.LPWStr)] StringBuilder pszArgs, int cch);
            void SetArguments([MarshalAs(UnmanagedType.LPWStr)] string pszArgs);
            void GetHotkey(out short pwHotkey);
            void SetHotkey(short wHotkey);
            void GetShowCmd(out int piShowCmd);
            void SetShowCmd(int iShowCmd);
            void GetIconLocation([Out, MarshalAs(UnmanagedType.LPWStr)] StringBuilder pszIconPath, int cch, out int piIcon);
            void SetIconLocation([MarshalAs(UnmanagedType.LPWStr)] string pszIconPath, int iIcon);
            void SetRelativePath([MarshalAs(UnmanagedType.LPWStr)] string pszPathRel, int dwReserved);
            void Resolve(IntPtr hwnd, int fFlags);
            void SetPath([MarshalAs(UnmanagedType.LPWStr)] string pszFile);
        }

        public static void Create(string link, string target, string workDir, string description)
        {
            Directory.CreateDirectory(Path.GetDirectoryName(link));
            var sl = (IShellLinkW)new CShellLink();
            try
            {
                sl.SetPath(target);
                sl.SetWorkingDirectory(workDir);
                sl.SetDescription(description);
                sl.SetIconLocation(target, 0);
                ((System.Runtime.InteropServices.ComTypes.IPersistFile)sl).Save(link, true);
            }
            finally { Marshal.FinalReleaseComObject(sl); }
        }
    }
}
