using System.Globalization;
using AsciiLive.Settings;

namespace AsciiLive.Features;

/// <summary>Entscheidet, ob gerade das Tag- oder das Nacht-Wallpaper dran ist.</summary>
internal static class DayNight
{
    /// <summary>true = Tag. Nach Uhrzeit oder nach Sonnenauf- und -untergang am Standort.</summary>
    public static bool IsDay(DayNightSettings s, DateTime now, double? lat, double? lon)
    {
        double hour = now.TimeOfDay.TotalHours, start = ParseTime(s.DayStart, 7), end = ParseTime(s.NightStart, 19);
        if (s.BySun && lat != null && lon != null) (start, end) = SunTimes(now, lat.Value, lon.Value);
        if (start == end) return true;
        // auch Zeiten über Mitternacht (z. B. Tag 22:00, Nacht 06:00) erlauben
        return start < end ? hour >= start && hour < end : hour >= start || hour < end;
    }

    public static double ParseTime(string? v, double fallback) =>
        TimeSpan.TryParseExact(v, @"h\:mm", CultureInfo.InvariantCulture, out var t) ? t.TotalHours : fallback;

    /// <summary>Sonnenauf- und -untergang in lokalen Stunden (Näherung auf wenige Minuten, wie in livescape.js).</summary>
    public static (double Rise, double Set) SunTimes(DateTime d, double lat, double lon)
    {
        double decl = 23.44 * Math.Sin(2 * Math.PI * (284 + d.DayOfYear) / 365) * Math.PI / 180;
        double phi = lat * Math.PI / 180;
        // -0,833 Grad: Lichtbrechung und Radius der Sonnenscheibe
        double cosH = (Math.Sin(-0.833 * Math.PI / 180) - Math.Sin(phi) * Math.Sin(decl)) / (Math.Cos(phi) * Math.Cos(decl));
        double half = Math.Acos(Math.Clamp(cosH, -1, 1)) * 12 / Math.PI;
        double b = 2 * Math.PI * (d.DayOfYear - 81) / 364;
        double eot = (9.87 * Math.Sin(2 * b) - 7.53 * Math.Cos(b) - 1.5 * Math.Sin(b)) / 60; // Zeitgleichung
        double noon = 12 + TimeZoneInfo.Local.GetUtcOffset(d).TotalHours - lon / 15 - eot;
        return (noon - half, noon + half);
    }
}
