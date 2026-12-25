using System;
using System.IO;
using System.Linq;
using System.Net;
using System.Security.Cryptography;
using System.Threading;

namespace AsciiLiveSetup
{
    /// <summary>
    /// Auftrag der App für ein Update. Die App startet dafür eine Kopie von Uninstall.exe (dieses Programm ohne Anhang) mit
    /// /update --url … --sha256 … --size … --version … --dir … --lang …
    /// Geladen wird nur von den Releases des Projekts, eingespielt nur eine Datei mit der von GitHub gemeldeten Prüfsumme.
    /// </summary>
    internal sealed class UpdateJob
    {
        public const string AllowedPrefix = "https://github.com/samet04/AsciiLive/releases/download/";

        public string Url, Sha256, Version = "", Dir, Lang, File;
        public long Size;

        /// <summary>null, wenn die Angaben fehlen oder nicht erlaubt sind.</summary>
        public static UpdateJob Parse(string[] args)
        {
            string Arg(string name) { int i = Array.IndexOf(args, name); return i >= 0 && i + 1 < args.Length ? args[i + 1] : null; }
            var job = new UpdateJob { Url = Arg("--url"), Sha256 = (Arg("--sha256") ?? "").ToLowerInvariant(), Version = Arg("--version") ?? "", Dir = Arg("--dir"), Lang = Arg("--lang") };
            long.TryParse(Arg("--size"), out job.Size);
            if (job.Url == null || !job.Url.StartsWith(AllowedPrefix, StringComparison.Ordinal) || job.Url.Contains("..")) return null;
            if (job.Sha256.Length != 64 || !job.Sha256.All(c => c >= '0' && c <= '9' || c >= 'a' && c <= 'f')) return null;
            if (!System.Version.TryParse(job.Version, out _)) return null;
            if (string.IsNullOrEmpty(job.Dir) || !System.IO.File.Exists(Path.Combine(job.Dir, Installer.ExeName)) || !System.IO.File.Exists(Path.Combine(job.Dir, Installer.UninstallerName))) return null;
            job.Dir = Path.GetFullPath(job.Dir).TrimEnd('\\', '/');
            job.File = Path.Combine(Path.GetDirectoryName(System.Reflection.Assembly.GetEntryAssembly().Location), "AsciiLive-Setup.exe");
            return job;
        }

        /// <summary>Lädt die Datei (progress: geladen, gesamt) und prüft sie. Wirft bei Fehlern und bei Abbruch.</summary>
        public void Download(Action<long, long> progress, CancellationToken ct)
        {
            ServicePointManager.SecurityProtocol |= SecurityProtocolType.Tls12;
            var req = (HttpWebRequest)WebRequest.Create(Url);
            req.UserAgent = "AsciiLive-Update";
            req.Timeout = req.ReadWriteTimeout = 30000;
            try
            {
                using (ct.Register(req.Abort))
                using (var resp = req.GetResponse())
                using (var src = resp.GetResponseStream())
                using (var dst = System.IO.File.Create(File))
                using (var sha = SHA256.Create())
                {
                    long total = resp.ContentLength > 0 ? resp.ContentLength : Size, done = 0;
                    var buf = new byte[1 << 16];
                    int n;
                    while ((n = src.Read(buf, 0, buf.Length)) > 0)
                    {
                        ct.ThrowIfCancellationRequested();
                        dst.Write(buf, 0, n);
                        sha.TransformBlock(buf, 0, n, null, 0);
                        done += n;
                        if (Size > 0 && done > Size) break; // mehr als angekündigt: die Prüfsumme kann nicht stimmen
                        progress(done, total);
                    }
                    sha.TransformFinalBlock(buf, 0, 0);
                    var hash = string.Concat(sha.Hash.Select(b => b.ToString("x2")));
                    if (hash != Sha256) throw new InvalidDataException(S.Get("errCheck"));
                }
            }
            catch (Exception ex)
            {
                Cleanup();
                ct.ThrowIfCancellationRequested();
                if (ex is WebException || ex is IOException && !(ex is InvalidDataException) && !(ex is DirectoryNotFoundException) && ex.InnerException != null)
                    throw new IOException(S.Get("errDownload"), ex);
                throw;
            }
        }

        public void Cleanup() { try { if (System.IO.File.Exists(File)) System.IO.File.Delete(File); } catch { } }
    }
}
