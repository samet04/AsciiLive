using System.Drawing.Drawing2D;
using System.Drawing.Imaging;
using System.Text;
using System.Text.Json.Nodes;

namespace AsciiLive.Wallpapers;

/// <summary>
/// Macht aus eigenen Fotos animierte ASCII-Wallpaper: Das Bild wird verkleinert in einen neuen Ordner
/// unter "Dokumente\AsciiLive\wallpapers" kopiert, dazu kommen wallpaper.json, index.html und main.js.
/// Die Effekte (Wasser, Wolken, Nebel) lassen sich danach in der Galerie einstellen.
/// </summary>
public static class PhotoImporter
{
    private const int MaxSize = 1600;

    /// <summary>Zeigt einen Dateidialog und importiert die gewählten Fotos. Gibt die Id des ersten neuen Wallpapers zurück.</summary>
    public static string? ImportWithDialog(IWin32Window? owner, out int count, out string? error)
    {
        count = 0;
        error = null;
        using var dlg = new OpenFileDialog
        {
            Title = Settings.Loc.Get("pickPhotos"),
            Filter = Settings.Loc.Get("images") + "|*.jpg;*.jpeg;*.png;*.bmp;*.gif;*.tif;*.tiff|" + Settings.Loc.Get("allFiles") + "|*.*",
            Multiselect = true,
        };
        if (dlg.ShowDialog(owner) != DialogResult.OK) return null;

        string? first = null;
        var errors = new StringBuilder();
        foreach (var file in dlg.FileNames)
        {
            try
            {
                var id = Import(file);
                first ??= id;
                count++;
            }
            catch (Exception ex)
            {
                errors.AppendLine($"{Path.GetFileName(file)}: {ex.Message}");
            }
        }
        if (errors.Length > 0) error = errors.ToString();
        return first;
    }

    public static string Import(string file)
    {
        var baseName = Path.GetFileNameWithoutExtension(file);
        var folderName = "foto-" + Sanitize(baseName);
        var dir = Path.Combine(WallpaperLibrary.UserDir, folderName);
        for (int n = 2; Directory.Exists(dir); n++) dir = Path.Combine(WallpaperLibrary.UserDir, $"{folderName}-{n}");
        Directory.CreateDirectory(dir);

        try
        {
            SaveResized(file, Path.Combine(dir, "photo.jpg"));

            var tplPath = Path.Combine(WallpaperLibrary.BuiltinDir, "_shared", "photo-template.json");
            var manifest = JsonNode.Parse(File.ReadAllText(tplPath))!.AsObject();
            manifest.Remove("_info");
            manifest["name"] = Prettify(baseName);
            manifest["author"] = Environment.UserName;
            File.WriteAllText(Path.Combine(dir, "wallpaper.json"), manifest.ToJsonString(new System.Text.Json.JsonSerializerOptions
            {
                WriteIndented = true,
                Encoder = System.Text.Encodings.Web.JavaScriptEncoder.UnsafeRelaxedJsonEscaping,
            }));

            File.WriteAllText(Path.Combine(dir, "index.html"),
                "<!doctype html>\n<html lang=\"de\">\n<head>\n  <meta charset=\"utf-8\">\n  <title>Foto</title>\n</head>\n<body>\n" +
                "  <script src=\"../_shared/ascii.js\"></script>\n  <script src=\"../_shared/photo.js\"></script>\n  <script src=\"main.js\"></script>\n</body>\n</html>\n");
            File.WriteAllText(Path.Combine(dir, "main.js"),
                "// Importiertes Foto. Effekte lassen sich in der Galerie einstellen oder hier genauer festlegen,\n" +
                "// z. B. effects: [{ type: \"water\", rect: [0, 0.7, 1, 1] }] – siehe _shared/photo.js.\n" +
                "AsciiPhoto({ image: \"photo.jpg\", effects: [] });\n");
        }
        catch
        {
            try { Directory.Delete(dir, recursive: true); } catch { /* egal */ }
            throw;
        }
        return "user/" + Path.GetFileName(dir);
    }

    private static void SaveResized(string src, string dst)
    {
        using var img = Image.FromFile(src);
        ApplyExifOrientation(img);
        double scale = Math.Min(1.0, (double)MaxSize / Math.Max(img.Width, img.Height));
        int w = Math.Max(1, (int)Math.Round(img.Width * scale)), h = Math.Max(1, (int)Math.Round(img.Height * scale));
        using var bmp = new Bitmap(w, h, PixelFormat.Format24bppRgb);
        using (var g = Graphics.FromImage(bmp))
        {
            g.Clear(Color.Black);
            g.InterpolationMode = InterpolationMode.HighQualityBicubic;
            g.SmoothingMode = SmoothingMode.HighQuality;
            g.PixelOffsetMode = PixelOffsetMode.HighQuality;
            g.DrawImage(img, 0, 0, w, h);
        }
        var codec = ImageCodecInfo.GetImageEncoders().First(c => c.FormatID == ImageFormat.Jpeg.Guid);
        using var ps = new EncoderParameters(1);
        ps.Param[0] = new EncoderParameter(System.Drawing.Imaging.Encoder.Quality, 88L);
        bmp.Save(dst, codec, ps);
    }

    private static void ApplyExifOrientation(Image img)
    {
        const int OrientationId = 0x0112;
        if (!img.PropertyIdList.Contains(OrientationId)) return;
        var value = img.GetPropertyItem(OrientationId)?.Value;
        if (value == null || value.Length == 0) return;
        var flip = value[0] switch
        {
            2 => RotateFlipType.RotateNoneFlipX,
            3 => RotateFlipType.Rotate180FlipNone,
            4 => RotateFlipType.Rotate180FlipX,
            5 => RotateFlipType.Rotate90FlipX,
            6 => RotateFlipType.Rotate90FlipNone,
            7 => RotateFlipType.Rotate270FlipX,
            8 => RotateFlipType.Rotate270FlipNone,
            _ => RotateFlipType.RotateNoneFlipNone,
        };
        if (flip != RotateFlipType.RotateNoneFlipNone) img.RotateFlip(flip);
    }

    internal static string Sanitize(string s)
    {
        var sb = new StringBuilder();
        foreach (var c in s.ToLowerInvariant())
        {
            if (char.IsLetterOrDigit(c)) sb.Append(c);
            else if (sb.Length > 0 && sb[^1] != '-') sb.Append('-');
        }
        var r = sb.ToString().Trim('-');
        if (r.Length > 40) r = r[..40];
        return r.Length == 0 ? "bild" : r;
    }

    internal static string Prettify(string s, string fallback = "Mein Foto")
    {
        s = s.Replace('_', ' ').Replace('-', ' ').Trim();
        return s.Length == 0 ? fallback : s;
    }
}
