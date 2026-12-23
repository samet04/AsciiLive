using Windows.Devices.Geolocation;

namespace AsciiLive.Features;

/// <summary>
/// Ungefährer Standort über die Windows-Ortung (nur, wenn der Nutzer "Standort automatisch" einschaltet).
/// Der Wert wird auf eine Nachkommastelle gerundet (rund 10 km) – das genügt für Wetter und Sonnenstand.
/// </summary>
internal static class LocationService
{
    public enum Result { Ok, Denied, Failed }

    public static async Task<(Result Result, double Lat, double Lon)> GetAsync()
    {
        try
        {
            if (await Geolocator.RequestAccessAsync() != GeolocationAccessStatus.Allowed) return (Result.Denied, 0, 0);
            var geo = new Geolocator { DesiredAccuracyInMeters = 5000 };
            var pos = await geo.GetGeopositionAsync(TimeSpan.FromHours(6), TimeSpan.FromSeconds(20));
            var p = pos.Coordinate.Point.Position;
            return (Result.Ok, Math.Round(p.Latitude, 1), Math.Round(p.Longitude, 1));
        }
        catch (UnauthorizedAccessException) { return (Result.Denied, 0, 0); }
        catch (Exception ex)
        {
            Host.WebViewSetup.Log("Standort: " + ex.Message);
            return (Result.Failed, 0, 0);
        }
    }
}
