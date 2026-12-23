using System.Diagnostics;
using System.Text.Json;
using System.Text.Json.Nodes;

namespace AsciiLive.Features;

/// <summary>
/// Stoppuhr hinter der Pomodoro-Kachel. Die Phasen (Fokus, Pause, lange Pause) ergeben sich aus der
/// gelaufenen Zeit und den Einstellungen der Kachel – genauso rechnet tiles.js.
/// </summary>
internal sealed class Pomodoro
{
    public readonly record struct Plan(int Work, int Short, int Long, int Rounds);

    private readonly Stopwatch _watch = new();
    public bool Running => _watch.IsRunning;
    public bool Started => _watch.ElapsedMilliseconds > 0;

    public void Toggle() { if (_watch.IsRunning) _watch.Stop(); else _watch.Start(); }
    public void Reset() => _watch.Reset();

    public string ToJson() => $"{{\"type\":\"pomodoro\",\"running\":{(Running ? "true" : "false")},\"elapsed\":{_watch.ElapsedMilliseconds}}}";

    /// <summary>Laufende Nummer der Phase seit dem Start und ihre Art ("focus", "shortBreak", "longBreak").</summary>
    public (long Index, string Phase) Current(Plan p)
    {
        double total = (p.Rounds * p.Work + (p.Rounds - 1) * p.Short + p.Long) * 60.0;
        double el = _watch.Elapsed.TotalSeconds, r = el % total;
        long idx = (long)(el / total) * p.Rounds * 2;
        for (int k = 0; k < p.Rounds; k++)
        {
            if (r < p.Work * 60) return (idx, "focus");
            r -= p.Work * 60; idx++;
            bool last = k == p.Rounds - 1;
            if (r < (last ? p.Long : p.Short) * 60) return (idx, last ? "longBreak" : "shortBreak");
            r -= (last ? p.Long : p.Short) * 60; idx++;
        }
        return (idx, "focus");
    }

    /// <summary>Zeiten der ersten Pomodoro-Kachel aus dem gespeicherten Layout.</summary>
    public static Plan ReadPlan(JsonObject? values)
    {
        var def = new Plan(25, 5, 15, 4);
        try
        {
            if (values?["layout"] is not JsonValue v || !v.TryGetValue<string>(out var s)) return def;
            var tile = (JsonNode.Parse(s)?["tiles"] as JsonArray)?.FirstOrDefault(t => t?["type"]?.GetValue<string>() == "pomodoro");
            if (tile == null) return def;
            int N(string key, int d) => tile[key] is JsonValue n && n.TryGetValue<double>(out var x) ? Math.Clamp((int)Math.Round(x), 1, 180) : d;
            return new Plan(N("work", 25), N("short", 5), N("long", 15), N("rounds", 4));
        }
        catch (Exception ex) when (ex is JsonException or InvalidOperationException) { return def; }
    }
}
