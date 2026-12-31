namespace AsciiLive.Desktop;

/// <summary>Was nach einer Prüfung der Einbettung zu tun ist.</summary>
public enum RepairStep { None, Reorder, FindAgain, ShowLayer }

/// <summary>
/// Entscheidet, wie eine gestörte, aber noch bestehende Einbettung repariert wird. Die Wallpaper laufen dabei immer
/// weiter und werden nie neu geladen. Klappt es nicht gleich, werden die Versuche seltener, damit nichts flackert.
/// </summary>
public sealed class EmbedRepair
{
    private const int MaxQuick = 8; // so viele Reparaturen in zehn Sekunden sind in Ordnung, danach nur noch in Ruhe

    private readonly Queue<long> _recent = new();
    private int _failed, _shown;
    private long _shownAt;
    private long _next;

    /// <summary>Gelungene Reparaturen seit dem Start (für die Support-Datei).</summary>
    public int Repaired { get; private set; }

    /// <summary>Nächster Schritt; now in Millisekunden.</summary>
    public RepairStep Next(EmbedState worst, bool targetUsable, long now)
    {
        if (worst is EmbedState.Ok or EmbedState.Lost) { _failed = 0; _next = 0; return RepairStep.None; }
        if (now < _next) return RepairStep.None;
        while (_recent.Count > 0 && now - _recent.Peek() > 10_000) _recent.Dequeue();
        if (_recent.Count >= MaxQuick) { _next = now + 10_000; _recent.Clear(); return RepairStep.None; }
        if (_failed == 0 && targetUsable) return RepairStep.Reorder;
        if (_failed < 2 || worst != EmbedState.Hidden) return RepairStep.FindAgain;
        // Nur dreimal in zehn Minuten selbst einblenden: Hält ein anderes Programm die Ebene absichtlich versteckt, geben wir nach.
        if (now - _shownAt > 600_000) _shown = 0;
        if (_shown >= 3) return RepairStep.FindAgain;
        _shown++;
        _shownAt = now;
        return RepairStep.ShowLayer;
    }

    /// <summary>Ergebnis des Schritts. Liefert true beim ersten Fehlschlag (nur dann ins Protokoll schreiben).</summary>
    public bool Done(bool ok, long now)
    {
        _recent.Enqueue(now);
        if (ok) { _failed = 0; _next = 0; Repaired++; return false; }
        _failed++;
        _next = now + (_failed < 3 ? 300 : _failed < 8 ? 2_000 : 10_000);
        return _failed == 1;
    }
}
