using System;
using System.IO;
using System.Text;

namespace AsciiLiveSetup
{
    /// <summary>
    /// Die App-Dateien hängen als ZIP am Ende dieser .exe:
    /// [Installer-Programm][ZIP][8 Byte Startposition des ZIP][8 Byte "ASCIILV1"].
    /// Fehlt der Anhang, ist dies der Deinstaller (dieselbe Datei ohne ZIP).
    /// </summary>
    internal static class Payload
    {
        private static readonly byte[] Magic = Encoding.ASCII.GetBytes("ASCIILV1");

        /// <summary>Startposition des ZIP oder -1, wenn kein Anhang vorhanden ist.</summary>
        public static long FindZip(string exePath)
        {
            using (var fs = File.OpenRead(exePath))
            {
                if (fs.Length < 16) return -1;
                fs.Seek(-16, SeekOrigin.End);
                var buf = new byte[16];
                if (fs.Read(buf, 0, 16) != 16) return -1;
                for (int i = 0; i < 8; i++) if (buf[8 + i] != Magic[i]) return -1;
                long start = BitConverter.ToInt64(buf, 0);
                return start > 0 && start < fs.Length - 16 ? start : -1;
            }
        }

        /// <summary>Lesbarer Ausschnitt des ZIP-Anhangs.</summary>
        public static Stream OpenZip(string exePath, long start)
        {
            var fs = File.OpenRead(exePath);
            return new SubStream(fs, start, fs.Length - 16 - start);
        }

        /// <summary>Nur den Programmteil (ohne Anhang) kopieren – das wird der Deinstaller.</summary>
        public static void CopyStub(string exePath, long start, string target)
        {
            using (var src = File.OpenRead(exePath))
            using (var dst = File.Create(target))
            {
                var buf = new byte[81920];
                long left = start;
                while (left > 0)
                {
                    int n = src.Read(buf, 0, (int)Math.Min(buf.Length, left));
                    if (n <= 0) break;
                    dst.Write(buf, 0, n);
                    left -= n;
                }
            }
        }
    }

    /// <summary>Schreibgeschützter Ausschnitt eines anderen Streams.</summary>
    internal sealed class SubStream : Stream
    {
        private readonly Stream _inner;
        private readonly long _start, _length;
        private long _pos;

        public SubStream(Stream inner, long start, long length) { _inner = inner; _start = start; _length = length; }

        public override bool CanRead => true;
        public override bool CanSeek => true;
        public override bool CanWrite => false;
        public override long Length => _length;
        public override long Position { get => _pos; set => _pos = Math.Max(0, Math.Min(_length, value)); }

        public override int Read(byte[] buffer, int offset, int count)
        {
            long left = _length - _pos;
            if (left <= 0) return 0;
            if (count > left) count = (int)left;
            _inner.Seek(_start + _pos, SeekOrigin.Begin);
            int n = _inner.Read(buffer, offset, count);
            _pos += n;
            return n;
        }

        public override long Seek(long offset, SeekOrigin origin)
        {
            long p = origin == SeekOrigin.Begin ? offset : origin == SeekOrigin.Current ? _pos + offset : _length + offset;
            Position = p;
            return _pos;
        }

        public override void Flush() { }
        public override void SetLength(long value) => throw new NotSupportedException();
        public override void Write(byte[] buffer, int offset, int count) => throw new NotSupportedException();
        protected override void Dispose(bool disposing) { if (disposing) _inner.Dispose(); base.Dispose(disposing); }
    }
}
