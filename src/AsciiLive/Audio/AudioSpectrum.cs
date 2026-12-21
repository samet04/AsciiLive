using NAudio.CoreAudioApi;
using NAudio.Dsp;
using NAudio.Wave;

namespace AsciiLive.Audio;

/// <summary>
/// Liest mit, was gerade über die Lautsprecher läuft (WASAPI-Loopback – kein Mikrofon!),
/// und zerlegt es per FFT in logarithmisch verteilte Frequenzbänder (0..1).
/// Läuft nur, solange ein Audio-Wallpaper aktiv ist.
/// </summary>
public sealed class AudioSpectrum : IDisposable
{
    public const int BandCount = 48;
    private const int FftLog2 = 11;               // 2048 Samples
    private const int FftSize = 1 << FftLog2;

    private readonly object _lock = new();
    private readonly float[] _ring = new float[FftSize];
    private int _ringPos, _newSamples;
    private readonly float[] _bands = new float[BandCount];
    private readonly float[] _window = new float[FftSize];
    private readonly Complex[] _fft = new Complex[FftSize];
    private float _gain = 1f;
    private WasapiLoopbackCapture? _capture;
    private int _sampleRate = 48000, _channels = 2;
    private bool _isFloat = true;
    private int _bytesPerSample = 4;

    public bool Running => _capture != null;

    public AudioSpectrum()
    {
        for (int i = 0; i < FftSize; i++) _window[i] = (float)(0.5 - 0.5 * Math.Cos(2 * Math.PI * i / (FftSize - 1)));
    }

    public void Start()
    {
        if (_capture != null) return;
        try
        {
            _capture = new WasapiLoopbackCapture();
            var f = _capture.WaveFormat;
            _sampleRate = f.SampleRate;
            _channels = Math.Max(1, f.Channels);
            _isFloat = f.Encoding == WaveFormatEncoding.IeeeFloat ||
                       (f.Encoding == WaveFormatEncoding.Extensible && f.BitsPerSample == 32);
            _bytesPerSample = f.BitsPerSample / 8;
            _capture.DataAvailable += OnData;
            _capture.RecordingStopped += (_, _) => { };
            _capture.StartRecording();
        }
        catch (Exception ex)
        {
            System.Diagnostics.Debug.WriteLine("Audio-Mitschnitt nicht möglich: " + ex.Message);
            _capture?.Dispose();
            _capture = null;
        }
    }

    public void Stop()
    {
        var c = _capture;
        _capture = null;
        if (c == null) return;
        try { c.StopRecording(); } catch { /* egal */ }
        c.Dispose();
        lock (_lock) Array.Clear(_bands);
    }

    private void OnData(object? sender, WaveInEventArgs e)
    {
        int frameBytes = _bytesPerSample * _channels;
        int frames = e.BytesRecorded / frameBytes;
        lock (_lock)
        {
            for (int i = 0; i < frames; i++)
            {
                float sum = 0;
                for (int c = 0; c < _channels; c++)
                {
                    int o = i * frameBytes + c * _bytesPerSample;
                    sum += _isFloat ? BitConverter.ToSingle(e.Buffer, o)
                         : _bytesPerSample == 2 ? BitConverter.ToInt16(e.Buffer, o) / 32768f
                         : BitConverter.ToInt32(e.Buffer, o) / 2147483648f;
                }
                _ring[_ringPos] = sum / _channels;
                _ringPos = (_ringPos + 1) % FftSize;
            }
            _newSamples += frames;
        }
    }

    /// <summary>Aktuelle Bänder berechnen (vom UI-Timer ca. 30x pro Sekunde aufgerufen).</summary>
    public float[] GetBands()
    {
        lock (_lock)
        {
            if (_newSamples > 0)
            {
                _newSamples = 0;
                for (int i = 0; i < FftSize; i++)
                {
                    _fft[i].X = _ring[(_ringPos + i) % FftSize] * _window[i];
                    _fft[i].Y = 0;
                }
                FastFourierTransform.FFT(true, FftLog2, _fft);

                float maxBand = 0;
                var raw = new float[BandCount];
                const double fMin = 40, fMax = 16000;
                for (int b = 0; b < BandCount; b++)
                {
                    double f0 = fMin * Math.Pow(fMax / fMin, (double)b / BandCount);
                    double f1 = fMin * Math.Pow(fMax / fMin, (double)(b + 1) / BandCount);
                    int i0 = Math.Max(1, (int)(f0 * FftSize / _sampleRate));
                    int i1 = Math.Min(FftSize / 2 - 1, Math.Max(i0 + 1, (int)(f1 * FftSize / _sampleRate)));
                    double acc = 0;
                    for (int i = i0; i < i1; i++) acc = Math.Max(acc, Math.Sqrt(_fft[i].X * _fft[i].X + _fft[i].Y * _fft[i].Y));
                    // dB-ähnliche Skala, höhere Frequenzen leicht anheben
                    float v = (float)Math.Max(0, (Math.Log10(acc * (1 + b * 0.08) + 1e-6) + 4.5) / 4.0);
                    raw[b] = v;
                    maxBand = Math.Max(maxBand, v);
                }
                // automatische Lautstärke-Anpassung
                _gain = maxBand > 0.05 ? Math.Max(_gain * 0.995f, maxBand) : _gain * 0.995f;
                _gain = Math.Max(_gain, 0.3f);
                for (int b = 0; b < BandCount; b++)
                {
                    float v = Math.Clamp(raw[b] / _gain, 0, 1);
                    _bands[b] = v > _bands[b] ? v : _bands[b] * 0.85f + v * 0.15f;
                }
            }
            else
            {
                // Stille: Loopback liefert dann keine Daten → langsam ausklingen lassen
                for (int b = 0; b < BandCount; b++) _bands[b] *= 0.9f;
            }
            return (float[])_bands.Clone();
        }
    }

    public void Dispose() => Stop();
}
