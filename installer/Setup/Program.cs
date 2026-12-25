using System;
using System.IO;
using System.Linq;
using System.Reflection;
using System.Threading;
using System.Windows.Forms;

namespace AsciiLiveSetup
{
    internal static class Program
    {
        /// <summary>
        /// Mit angehängten App-Dateien: Installer. Ohne Anhang (als Uninstall.exe im Programmordner): Deinstaller.
        /// /update … = Update aus der App (siehe UpdateJob), /S = ohne Fenster, /uninstall = Deinstallation erzwingen, --preview &lt;Ordner&gt; = Seiten als PNG ausgeben.
        /// </summary>
        [STAThread]
        private static int Main(string[] args)
        {
            S.Init();
            var exe = Assembly.GetEntryAssembly().Location;
            bool silent = args.Any(a => a.Equals("/S", StringComparison.OrdinalIgnoreCase) || a == "--silent");

            int pi = Array.IndexOf(args, "--preview");
            if (pi >= 0 && pi + 1 < args.Length) { Preview.Render(args[pi + 1], args.Skip(pi + 2).FirstOrDefault()); return 0; }
            return Run(exe, args, silent);
        }

        [System.Runtime.CompilerServices.MethodImpl(System.Runtime.CompilerServices.MethodImplOptions.NoInlining)]
        private static int Run(string exe, string[] args, bool silent)
        {
            using (var mutex = new Mutex(true, "AsciiLive.Setup", out bool first))
            {
                if (!first) return 2;
                var inst = new Installer(exe);
                // Update aus der App heraus: laden, prüfen, einspielen, neu starten
                if (args.Any(a => a.Equals("/update", StringComparison.OrdinalIgnoreCase)))
                {
                    var job = UpdateJob.Parse(args);
                    if (job == null) return 3;
                    S.Use(job.Lang);
                    Application.EnableVisualStyles();
                    Application.SetCompatibleTextRenderingDefault(false);
                    Gui.Update(inst, job);
                    return 0;
                }
                bool uninstall = !inst.HasPayload || args.Any(a => a.Equals("/uninstall", StringComparison.OrdinalIgnoreCase));

                if (silent)
                {
                    try
                    {
                        if (uninstall) { inst.Uninstall(false); inst.ScheduleSelfDelete(); }
                        else inst.Install();
                        return 0;
                    }
                    catch (Exception ex)
                    {
                        try { File.AppendAllText(Path.Combine(Path.GetTempPath(), "AsciiLiveSetup.log"), DateTime.Now + " " + ex + Environment.NewLine); } catch { }
                        return 1;
                    }
                }

                Application.EnableVisualStyles();
                Application.SetCompatibleTextRenderingDefault(false);
                // Installer ohne Anhang, aber auch nichts installiert → kaputter Download
                if (!inst.HasPayload && Installer.ReadInstalledDir() == null && !File.Exists(Path.Combine(Path.GetDirectoryName(exe), Installer.ExeName)))
                {
                    MessageBox.Show(S.Get("broken"), "AsciiLive", MessageBoxButtons.OK, MessageBoxIcon.Warning);
                    return 1;
                }
                Gui.Run(inst, uninstall);
                return 0;
            }
        }
    }

    /// <summary>Fensterstart in eigener Klasse, damit der stille Modus nie Fenster-Typen laden muss.</summary>
    internal static class Gui
    {
        public static void Run(Installer inst, bool uninstall) => Application.Run(new SetupForm(inst, uninstall));
        public static void Update(Installer inst, UpdateJob job) => Application.Run(new SetupForm(inst, false, job));
    }

    /// <summary>Entwicklungshilfe: alle Seiten als Bilder rendern (z. B. unter Linux mit Mono).</summary>
    internal static class Preview
    {
        public static void Render(string dir, string lang)
        {
            if (!string.IsNullOrEmpty(lang)) S.Lang = lang;
            Directory.CreateDirectory(dir);
            var ui = new Ui { Version = "1.3.0", Folder = @"C:\Users\Samet\AppData\Local\Programs\AsciiLive", OptAutostart = true };
            void Shot(string name, Page p, Action<Ui> setup = null)
            {
                ui.SetPage(p);
                ui.PageSince = DateTime.UtcNow.AddSeconds(-5);
                setup?.Invoke(ui);
                for (int i = 0; i < 20; i++) ui.Tick(0.033);
                ui.Progress = ui.ProgressTarget;
                using (var bmp = new System.Drawing.Bitmap(Ui.W * 2, Ui.H * 2))
                using (var g = System.Drawing.Graphics.FromImage(bmp))
                {
                    ui.Paint(g, 2);
                    bmp.Save(Path.Combine(dir, name + ".png"), System.Drawing.Imaging.ImageFormat.Png);
                }
            }
            Shot("1-welcome", Page.Welcome);
            Shot("1b-welcome-hover", Page.Welcome, u => u.Hovered = "primary");
            Shot("1c-update", Page.Welcome, u => u.IsUpdate = true);
            Shot("2-progress", Page.Progress, u => { u.IsUpdate = false; u.ProgressTarget = 0.62; u.ProgressText = "wallpapers/kirschbluete/main.js"; u.Hovered = null; });
            Shot("2b-download", Page.Download, u => { u.IsUpdate = true; u.UpdateMode = true; u.Version = "1.6.1"; u.ProgressTarget = 0.62; u.ProgressText = "46 / 74 MB"; u.Hovered = null; });
            Shot("2c-updated", Page.Done, u => u.WebViewMissing = false);
            Shot("2d-update-error", Page.Error, u => u.ErrorText = S.Get("errDownload"));
            Shot("2e-update-error2", Page.Error, u => { u.ErrorText = S.Get("errCheck"); });
            Shot("3-done", Page.Done, u => { u.UpdateMode = false; u.WebViewMissing = true; });
            Shot("4-error", Page.Error, u => u.ErrorText = "Zugriff auf den Pfad \"C:\\Users\\Samet\\AppData\\Local\\Programs\\AsciiLive\\AsciiLive.exe\" wurde verweigert.");
            Shot("5-uninstall", Page.UConfirm);
            Shot("6-removed", Page.UDone);
        }
    }
}
