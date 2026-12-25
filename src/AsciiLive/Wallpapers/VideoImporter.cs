using System.Text.Json.Nodes;
using Windows.Media.MediaProperties;
using Windows.Media.Transcoding;
using Windows.Storage;
using Windows.Storage.FileProperties;

namespace AsciiLive.Wallpapers;

/// <summary>
/// Macht aus eigenen Videos und GIFs ASCII-Wallpaper. Umgerechnet wird live im Wallpaper (_shared/video.js);
/// hier entsteht nur der Ordner unter "Dokumente\AsciiLive\wallpapers" mit einer Kopie des Videos.
/// Große Videos und Formate, die der Browser nicht kennt, werden dabei mit den Bordmitteln von Windows
/// in H.264 mit höchstens 720 Zeilen umgewandelt: Für ASCII reicht das, und es spart beim Abspielen viel Leistung.
/// </summary>
public static class VideoImporter
{
    private const int MaxLines = 720;
    private static readonly string[] Playable = { ".mp4", ".m4v", ".mov", ".webm", ".mkv", ".ogv" };
    private static readonly string[] Animated = { ".gif", ".webp" };
    public static readonly string[] Extensions = Playable.Concat(Animated).Concat(new[] { ".avi", ".wmv", ".mpg", ".mpeg", ".m2ts", ".mts", ".ts", ".3gp", ".asf" }).ToArray();

    public static bool IsVideo(string file) => Extensions.Contains(Path.GetExtension(file).ToLowerInvariant());

    public static string[] PickFiles(IWin32Window? owner)
    {
        using var dlg = new OpenFileDialog
        {
            Title = Settings.Loc.Get("pickVideos"),
            Filter = Settings.Loc.Get("videos") + "|" + string.Join(";", Extensions.Select(e => "*" + e)) + "|" + Settings.Loc.Get("allFiles") + "|*.*",
            Multiselect = true,
        };
        return dlg.ShowDialog(owner) == DialogResult.OK ? dlg.FileNames : Array.Empty<string>();
    }

    /// <summary>Importiert ein Video und gibt die Id des neuen Wallpapers zurück. progress: 0..100.</summary>
    public static async Task<string> ImportAsync(string file, IProgress<double> progress, CancellationToken ct)
    {
        var ext = Path.GetExtension(file).ToLowerInvariant();
        var baseName = Path.GetFileNameWithoutExtension(file);
        var folderName = "video-" + PhotoImporter.Sanitize(baseName);
        var dir = Path.Combine(WallpaperLibrary.UserDir, folderName);
        for (int n = 2; Directory.Exists(dir); n++) dir = Path.Combine(WallpaperLibrary.UserDir, $"{folderName}-{n}");
        Directory.CreateDirectory(dir);

        try
        {
            string target;
            if (Animated.Contains(ext))
            {
                target = "video" + ext;
                await CopyAsync(file, Path.Combine(dir, target), progress, ct);
            }
            else
            {
                target = "video.mp4";
                if (!await TryConvertAsync(file, dir, target, progress, ct))
                {
                    if (!Playable.Contains(ext)) throw new NotSupportedException(Settings.Loc.Get("videoUnsupported"));
                    if (ext is ".webm" or ".mkv" or ".ogv") target = "video.webm"; // Browser erkennt den Inhalt selbst
                    await CopyAsync(file, Path.Combine(dir, target), progress, ct);
                }
            }
            WriteWallpaper(dir, target, baseName);
        }
        catch
        {
            try { Directory.Delete(dir, recursive: true); } catch { /* egal */ }
            throw;
        }
        return "user/" + Path.GetFileName(dir);
    }

    private static void WriteWallpaper(string dir, string target, string baseName)
    {
        var manifest = JsonNode.Parse(File.ReadAllText(Path.Combine(WallpaperLibrary.BuiltinDir, "_shared", "video-template.json")))!.AsObject();
        manifest.Remove("_info");
        manifest["name"] = PhotoImporter.Prettify(baseName, "Mein Video");
        manifest["author"] = Environment.UserName;
        File.WriteAllText(Path.Combine(dir, "wallpaper.json"), manifest.ToJsonString(new System.Text.Json.JsonSerializerOptions
        {
            WriteIndented = true,
            Encoder = System.Text.Encodings.Web.JavaScriptEncoder.UnsafeRelaxedJsonEscaping,
        }));
        var src = Path.Combine(WallpaperLibrary.BuiltinDir, "_video");
        File.Copy(Path.Combine(src, "index.html"), Path.Combine(dir, "index.html"));
        File.WriteAllText(Path.Combine(dir, "main.js"), File.ReadAllText(Path.Combine(src, "main.js")).Replace("video.mp4", target));
    }

    /// <summary>Wandelt um, wenn es sich lohnt oder nötig ist. false = Original kopieren.</summary>
    private static async Task<bool> TryConvertAsync(string file, string dir, string target, IProgress<double> progress, CancellationToken ct)
    {
        var dst = Path.Combine(dir, target);
        try
        {
            var source = await StorageFile.GetFileFromPathAsync(file).AsTask(ct);
            var info = await MediaEncodingProfile.CreateFromFileAsync(source).AsTask(ct);
            var props = await source.Properties.GetVideoPropertiesAsync().AsTask(ct);
            var v = info?.Video;
            if (v == null || v.Width == 0 || v.Height == 0) return false;

            var ext = Path.GetExtension(file).ToLowerInvariant();
            double fps = v.FrameRate is { Denominator: > 0 } r ? (double)r.Numerator / r.Denominator : 0;
            bool native = ext is ".mp4" or ".m4v" or ".mov" && string.Equals(v.Subtype, "H264", StringComparison.OrdinalIgnoreCase);
            bool small = Math.Min(v.Width, v.Height) <= 800 && fps <= 31;
            if ((native && small) || (ext == ".webm" && small)) return false;
            // Hochkant gefilmte Handyvideos tragen eine Drehung, die beim Umwandeln verloren gehen kann: lieber kopieren
            if (native && props.Orientation != VideoOrientation.Normal) return false;

            double k = Math.Min(1.0, (double)MaxLines / Math.Min(v.Width, v.Height));
            var profile = MediaEncodingProfile.CreateMp4(VideoEncodingQuality.HD720p);
            profile.Video.Width = Even(v.Width * k);
            profile.Video.Height = Even(v.Height * k);
            profile.Video.Bitrate = 6_000_000;
            if (fps is > 1 and <= 31) { profile.Video.FrameRate.Numerator = v.FrameRate!.Numerator; profile.Video.FrameRate.Denominator = v.FrameRate.Denominator; }
            else { profile.Video.FrameRate.Numerator = 30; profile.Video.FrameRate.Denominator = 1; }
            if (info!.Audio == null) profile.Audio = null;

            var folder = await StorageFolder.GetFolderFromPathAsync(dir).AsTask(ct);
            var output = await folder.CreateFileAsync(target, CreationCollisionOption.ReplaceExisting).AsTask(ct);
            var coder = new MediaTranscoder { HardwareAccelerationEnabled = true };
            var prepared = await coder.PrepareFileTranscodeAsync(source, output, profile).AsTask(ct);
            if (!prepared.CanTranscode) { Drop(dst); return false; }
            await prepared.TranscodeAsync().AsTask(ct, progress);
            if (new FileInfo(dst).Length > 1000) return true;
        }
        catch (OperationCanceledException) { throw; }
        catch (Exception ex)
        {
            System.Diagnostics.Debug.WriteLine("Video umwandeln: " + ex.Message);
        }
        Drop(dst);
        return false;
    }

    private static uint Even(double x) => (uint)Math.Max(2, Math.Round(x / 2) * 2);
    private static void Drop(string f) { try { File.Delete(f); } catch { /* wird gleich überschrieben */ } }

    private static async Task CopyAsync(string src, string dst, IProgress<double> progress, CancellationToken ct)
    {
        await using var a = new FileStream(src, FileMode.Open, FileAccess.Read, FileShare.Read, 1 << 20, useAsync: true);
        await using var b = new FileStream(dst, FileMode.Create, FileAccess.Write, FileShare.None, 1 << 20, useAsync: true);
        var buf = new byte[1 << 20];
        long done = 0;
        int n;
        while ((n = await a.ReadAsync(buf, ct)) > 0)
        {
            await b.WriteAsync(buf.AsMemory(0, n), ct);
            done += n;
            progress.Report(a.Length > 0 ? done * 100.0 / a.Length : 0);
        }
    }
}
