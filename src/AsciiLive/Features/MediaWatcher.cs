using System.Drawing.Drawing2D;
using System.Drawing.Imaging;
using System.Runtime.InteropServices;
using System.Text.Json.Nodes;
using AsciiLive.Host;
using Windows.Media.Control;
using Windows.Storage.Streams;

namespace AsciiLive.Features;

/// <summary>
/// Laufende Musik für die Kachel "Läuft gerade": liest die Mediensteuerung von Windows
/// (Spotify, Browser, Media Player …). Es wird nur gelesen, nichts gespeichert oder verschickt.
/// </summary>
internal sealed class MediaWatcher
{
    private const int ArtSize = 24; // Kantenlänge des verkleinerten Albumbilds

    private GlobalSystemMediaTransportControlsSessionManager? _manager;
    private string _artKey = "";
    private string? _art;
    private bool _busy;

    /// <summary>Aktueller Titel als {"type":"media", …}; null, solange die letzte Abfrage noch läuft.</summary>
    public async Task<JsonObject?> ReadAsync()
    {
        if (_busy) return null;
        _busy = true;
        try
        {
            _manager ??= await GlobalSystemMediaTransportControlsSessionManager.RequestAsync();
            var session = Pick(_manager);
            var none = new JsonObject { ["type"] = "media", ["title"] = "" };
            if (session == null) return none;
            var props = await session.TryGetMediaPropertiesAsync();
            if (props == null || string.IsNullOrWhiteSpace(props.Title)) return none;

            var playing = session.GetPlaybackInfo()?.PlaybackStatus == GlobalSystemMediaTransportControlsSessionPlaybackStatus.Playing;
            var tl = session.GetTimelineProperties();
            double dur = 0, pos = 0;
            if (tl != null)
            {
                dur = Math.Max(0, (tl.EndTime - tl.StartTime).TotalSeconds);
                pos = Math.Max(0, (tl.Position - tl.StartTime).TotalSeconds);
                // Windows meldet die Position nur ab und zu – die Zeit seitdem dazurechnen
                var since = (DateTimeOffset.Now - tl.LastUpdatedTime).TotalSeconds;
                if (playing && since is > 0 and < 36000) pos += since;
                if (dur > 0) pos = Math.Min(pos, dur);
            }

            var key = props.Title + "|" + props.Artist + "|" + props.AlbumTitle;
            if (key != _artKey) { _art = await ReadArtAsync(props.Thumbnail); _artKey = key; }
            return new JsonObject
            {
                ["type"] = "media",
                ["title"] = props.Title,
                ["artist"] = string.IsNullOrWhiteSpace(props.Artist) ? props.AlbumArtist ?? "" : props.Artist,
                ["album"] = props.AlbumTitle ?? "",
                ["playing"] = playing,
                ["pos"] = Math.Round(pos, 1),
                ["dur"] = Math.Round(dur, 1),
                ["art"] = _art,
            };
        }
        catch (Exception ex)
        {
            // z. B. wenn der Player gerade beendet wurde: beim nächsten Mal neu verbinden
            WebViewSetup.Log("Medien: " + ex.Message);
            _manager = null;
            return new JsonObject { ["type"] = "media", ["title"] = "" };
        }
        finally { _busy = false; }
    }

    /// <summary>Bevorzugt die Sitzung, in der wirklich etwas läuft (sonst zeigt Windows z. B. einen pausierten Browser-Tab).</summary>
    private static GlobalSystemMediaTransportControlsSession? Pick(GlobalSystemMediaTransportControlsSessionManager m)
    {
        var current = m.GetCurrentSession();
        static bool Plays(GlobalSystemMediaTransportControlsSession? s) =>
            s?.GetPlaybackInfo()?.PlaybackStatus == GlobalSystemMediaTransportControlsSessionPlaybackStatus.Playing;
        if (Plays(current)) return current;
        foreach (var s in m.GetSessions())
            if (Plays(s)) return s;
        return current;
    }

    /// <summary>Albumbild auf 24x24 verkleinern und als Base64 (RGB) zurückgeben.</summary>
    private static async Task<string?> ReadArtAsync(IRandomAccessStreamReference? thumb)
    {
        if (thumb == null) return null;
        try
        {
            using var ras = await thumb.OpenReadAsync();
            using var ms = new MemoryStream();
            await ras.AsStreamForRead().CopyToAsync(ms);
            ms.Position = 0;
            using var src = Image.FromStream(ms);
            using var bmp = new Bitmap(ArtSize, ArtSize, PixelFormat.Format24bppRgb);
            using (var g = Graphics.FromImage(bmp))
            {
                g.InterpolationMode = InterpolationMode.HighQualityBicubic;
                g.PixelOffsetMode = PixelOffsetMode.HighQuality;
                int side = Math.Min(src.Width, src.Height); // mittiges Quadrat (Videos haben breite Vorschaubilder)
                g.DrawImage(src, new Rectangle(0, 0, ArtSize, ArtSize), (src.Width - side) / 2, (src.Height - side) / 2, side, side, GraphicsUnit.Pixel);
            }
            var data = bmp.LockBits(new Rectangle(0, 0, ArtSize, ArtSize), ImageLockMode.ReadOnly, PixelFormat.Format24bppRgb);
            var rgb = new byte[ArtSize * ArtSize * 3];
            try
            {
                var row = new byte[ArtSize * 3];
                for (int y = 0; y < ArtSize; y++)
                {
                    Marshal.Copy(data.Scan0 + y * data.Stride, row, 0, row.Length);
                    for (int x = 0; x < ArtSize; x++)
                    {
                        int o = (y * ArtSize + x) * 3;
                        rgb[o] = row[x * 3 + 2]; rgb[o + 1] = row[x * 3 + 1]; rgb[o + 2] = row[x * 3]; // BGR → RGB
                    }
                }
            }
            finally { bmp.UnlockBits(data); }
            return Convert.ToBase64String(rgb);
        }
        catch { return null; } // manche Player liefern kein lesbares Bild
    }
}
