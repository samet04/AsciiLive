using System;
using System.Collections.Generic;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Text;
using System.Linq;
using System.Text;

namespace AsciiLiveSetup
{
    internal enum Page { Welcome, Download, Progress, Done, Error, UConfirm, UProgress, UDone }

    /// <summary>
    /// Die komplette Oberfläche, selbst gezeichnet (keine Windows-Steuerelemente).
    /// Alle Maße in "logischen" Pixeln bei 96 DPI; Paint skaliert auf die echte Auflösung.
    /// </summary>
    internal sealed class Ui
    {
        public const int W = 800, H = 500;

        // Farben wie in der Galerie
        public static readonly Color Bg = Hex("#0f0f10"), Surface = Hex("#1a1a1c"), Hover = Hex("#222225"), Line = Hex("#2a2a2e"),
            Text = Hex("#ececee"), Muted = Hex("#8c8c94"), Faint = Hex("#5c5c63"), Brand = Hex("#e9be43"), Danger = Hex("#ef6b6b");

        public Page Page = Page.Welcome;
        public DateTime PageSince = DateTime.UtcNow;
        public string Version = "";
        public bool IsUpdate;
        public bool UpdateMode;       // aus der App gestartet: laden, einspielen, neu starten
        public bool OptDesktop, OptAutostart = true, OptRemoveData;
        public string Folder = "";
        public double Progress;       // angezeigt (weich nachgeführt)
        public double ProgressTarget; // tatsächlich
        public string ProgressText = "";
        public string ErrorText = "";
        public bool WebViewMissing;
        public string Hovered;
        public string Pressed;

        public readonly List<KeyValuePair<RectangleF, string>> Hits = new List<KeyValuePair<RectangleF, string>>();

        private readonly Donut _donut = new Donut();
        private readonly string _uiFont, _monoFont;

        public Ui()
        {
            var installed = new InstalledFontCollection().Families.Select(f => f.Name).ToList();
            string Pick(params string[] names) => names.FirstOrDefault(n => installed.Contains(n)) ?? FontFamily.GenericSansSerif.Name;
            _uiFont = Pick("Segoe UI Variable Display", "Segoe UI", "Inter", "DejaVu Sans");
            _monoFont = Pick("Cascadia Mono", "Cascadia Code", "Consolas", "DejaVu Sans Mono");
        }

        public void SetPage(Page p)
        {
            Page = p;
            PageSince = DateTime.UtcNow;
            Hovered = null;
        }

        /// <summary>Animation weiterschalten (ca. 30 Mal pro Sekunde).</summary>
        public void Tick(double dt)
        {
            double speed = Page == Page.Download || Page == Page.Progress || Page == Page.UProgress ? 3.2 : Page == Page.Done || Page == Page.UDone ? 0.6 : 1.0;
            _donut.Step(dt, speed);
            Progress += (ProgressTarget - Progress) * Math.Min(1, dt * 8);
            if (Math.Abs(ProgressTarget - Progress) < 0.001) Progress = ProgressTarget;
        }

        // ================================================================== Zeichnen

        public void Paint(Graphics g, float scale)
        {
            g.ScaleTransform(scale, scale);
            g.SmoothingMode = SmoothingMode.AntiAlias;
            g.TextRenderingHint = TextRenderingHint.AntiAliasGridFit;
            g.PixelOffsetMode = PixelOffsetMode.HighQuality;
            g.Clear(Bg);
            Hits.Clear();

            DrawArt(g);
            DrawChrome(g);

            // Seite weich einblenden: leicht von unten, Deckkraft 0 → 1
            double t = Math.Min(1, (DateTime.UtcNow - PageSince).TotalMilliseconds / 320.0);
            double e = 1 - Math.Pow(1 - t, 3);
            float a = (float)e, dy = (float)((1 - e) * 10);
            var state = g.Save();
            g.TranslateTransform(0, dy);
            switch (Page)
            {
                case Page.Welcome: DrawWelcome(g, a); break;
                case Page.Progress: DrawProgress(g, a, UpdateMode ? S.Get("kickerUpdate") + "  ·  v" + Version : S.Get("kickerProgress"), S.Get(UpdateMode ? "updating" : "progress")); break;
                case Page.Download:
                    DrawProgress(g, a, S.Get("kickerUpdate") + "  ·  v" + Version, S.Get("downloading"));
                    Link(g, a, "cancel", S.Get("cancel"), X0, H - 48 - 42 + 11, 13.5f);
                    break;
                case Page.Done: DrawDone(g, a); break;
                case Page.Error: DrawError(g, a); break;
                case Page.UConfirm: DrawUConfirm(g, a); break;
                case Page.UProgress: DrawProgress(g, a, S.Get("kickerUninstall"), S.Get("removing")); break;
                case Page.UDone: DrawUDone(g, a); break;
            }
            g.Restore(state);

            // feiner Rahmen (unter Windows 11 übernimmt DWM die runden Ecken)
            using (var pen = new Pen(Line)) g.DrawRectangle(pen, 0, 0, W - 1, H - 1);
        }

        private const float X0 = 48;

        private void DrawChrome(Graphics g)
        {
            // Schriftzug oben links
            using (var f = Mono(14, FontStyle.Bold))
            {
                float x = X0, y = 24;
                x += DrawText(g, "ascii", f, Text, x, y);
                x += DrawText(g, "//", f, Brand, x, y);
                DrawText(g, "live", f, Text, x, y);
            }
            // Minimieren und Schließen
            var close = new RectangleF(W - 52, 12, 36, 30);
            var min = new RectangleF(W - 90, 12, 36, 30);
            bool busy = Page == Page.Progress || Page == Page.UProgress;
            foreach (var (r, id) in new[] { (min, "min"), (close, "close") })
            {
                if (busy && id == "close") continue;
                if (Hovered == id) using (var b = new SolidBrush(id == "close" ? Color.FromArgb(60, Danger) : Hover)) FillRound(g, b, r, 7);
                Hits.Add(new KeyValuePair<RectangleF, string>(r, id));
            }
            using (var pen = new Pen(Hovered == "min" ? Text : Muted, 1.3f))
                g.DrawLine(pen, min.X + 13, min.Y + 15.5f, min.Right - 13, min.Y + 15.5f);
            if (!busy)
                using (var pen = new Pen(Hovered == "close" ? Text : Muted, 1.3f))
                {
                    float cx = close.X + 18, cy = close.Y + 15;
                    g.DrawLine(pen, cx - 5, cy - 5, cx + 5, cy + 5);
                    g.DrawLine(pen, cx - 5, cy + 5, cx + 5, cy - 5);
                }
        }

        /// <summary>Rechts: sich drehender ASCII-Torus.</summary>
        private void DrawArt(Graphics g)
        {
            const int cols = Donut.Cols, rows = Donut.Rows;
            var buf = _donut.Frame();
            using (var f = Mono(11.5f))
            {
                float cw = 7.0f, ch = 13.2f;
                float ox = W - 52 - cols * cw, oy = (H - rows * ch) / 2 + 6;
                // Zeichen nach Helligkeitsstufe bündeln → wenige DrawString-Aufrufe
                const string ramp = ".,-~:;=!*#$@";
                var sf = new StringFormat(StringFormat.GenericTypographic) { FormatFlags = StringFormatFlags.MeasureTrailingSpaces | StringFormatFlags.NoWrap };
                for (int level = 0; level < ramp.Length; level++)
                {
                    var sb = new StringBuilder();
                    bool any = false;
                    for (int y = 0; y < rows; y++)
                    {
                        for (int x = 0; x < cols; x++)
                        {
                            int v = buf[y * cols + x];
                            if (v == level) { sb.Append(ramp[level]); any = true; }
                            else sb.Append(' ');
                        }
                        sb.Append('\n');
                    }
                    if (!any) continue;
                    double k = level / (double)(ramp.Length - 1);
                    Color c = k > 0.82 ? Brand : Mix(Hex("#3c3c43"), Text, Math.Pow(k / 0.82, 1.2));
                    int alpha = (int)(70 + 185 * k);
                    using (var b = new SolidBrush(Color.FromArgb(alpha, c)))
                        for (int y = 0; y < rows; y++)
                        {
                            // zeilenweise zeichnen, damit der Zeilenabstand exakt bleibt
                            var line = sb.ToString(y * (cols + 1), cols);
                            if (line.Trim().Length == 0) continue;
                            g.DrawString(line, f, b, ox, oy + y * ch, sf);
                        }
                }
            }
        }

        private void DrawWelcome(Graphics g, float a)
        {
            float y = 104;
            Kicker(g, a, (IsUpdate ? S.Get("update").ToUpperInvariant() : S.Get("kicker")) + "  ·  v" + Version, Brand, y);
            y += 30;
            y = Title(g, a, IsUpdate ? S.Get("titleUpdate", Version) : S.Get("title"), y);
            y += 10;
            using (var f = UF(13.5f)) DrawText(g, IsUpdate ? S.Get("subUpdate") : S.Get("sub"), f, Fade(Muted, a), X0, y);
            y += 46;
            Toggle(g, a, "desktop", S.Get("optDesktop"), OptDesktop, y);
            y += 36;
            Toggle(g, a, "autostart", S.Get("optAutostart"), OptAutostart, y);
            y += 44;
            // Zielordner
            using (var fl = UF(12.5f))
            using (var fm = Mono(11.5f))
            {
                float x = X0;
                x += DrawText(g, S.Get("folder"), fl, Fade(Faint, a), x, y + 1) + 10;
                string shown = Ellipsize(g, Folder, fm, 236);
                x += DrawText(g, shown, fm, Fade(Muted, a), x, y + 2) + 12;
                Link(g, a, "folder", S.Get("change"), x, y, 12.5f);
            }
            float by = H - 48 - 42;
            Button(g, a, "primary", IsUpdate ? S.Get("update") : S.Get("install"), X0, by, true);
            Link(g, a, "cancel", S.Get("cancel"), X0 + ButtonWidth(g, IsUpdate ? S.Get("update") : S.Get("install")) + 22, by + 11, 13.5f);
        }

        private void DrawProgress(Graphics g, float a, string kicker, string title)
        {
            float y = 104;
            Kicker(g, a, kicker, Brand, y);
            y += 30;
            y = Title(g, a, title, y);
            y += 34;
            int pct = (int)Math.Round(Progress * 100);
            using (var f = Mono(54, FontStyle.Bold))
            {
                float w = DrawText(g, pct.ToString(), f, Fade(Text, a), X0 - 3, y);
                using (var f2 = Mono(20)) DrawText(g, "%", f2, Fade(Brand, a), X0 + w + 4, y + 36);
            }
            y += 92;
            float bw = 330;
            using (var track = new SolidBrush(Fade(Line, a))) FillRound(g, track, new RectangleF(X0, y, bw, 3), 1.5f);
            using (var fill = new SolidBrush(Fade(Brand, a))) if (Progress > 0.001) FillRound(g, fill, new RectangleF(X0, y, (float)(bw * Progress), 3), 1.5f);
            y += 16;
            using (var f = Mono(11)) DrawText(g, Ellipsize(g, ProgressText ?? "", f, bw), f, Fade(Faint, a), X0, y);
        }

        private void DrawDone(Graphics g, float a)
        {
            float y = 104;
            Kicker(g, a, S.Get("kickerDone") + "  ·  v" + Version, Brand, y);
            y += 30;
            y = Title(g, a, S.Get(UpdateMode ? "updated" : "done"), y);
            y += 12;
            y = Paragraph(g, a, S.Get(UpdateMode ? "updatedSub" : "doneSub"), y);
            if (WebViewMissing)
            {
                y += 18;
                using (var b = new SolidBrush(Fade(Brand, a))) g.FillEllipse(b, X0, y + 6, 6, 6);
                Link(g, a, "webview", S.Get("webview"), X0 + 14, y, 12.5f, Brand);
            }
            float by = H - 48 - 42;
            if (UpdateMode) { Button(g, a, "close2", S.Get("close"), X0, by, true); return; }
            Button(g, a, "launch", S.Get("launch"), X0, by, true);
            Link(g, a, "close2", S.Get("close"), X0 + ButtonWidth(g, S.Get("launch")) + 22, by + 11, 13.5f);
        }

        private void DrawError(Graphics g, float a)
        {
            float y = 104;
            Kicker(g, a, S.Get("kickerError"), Danger, y);
            y += 30;
            y = Title(g, a, S.Get("error"), y);
            y += 12;
            Paragraph(g, a, ErrorText, y, 340, 4);
            float by = H - 48 - 42;
            Button(g, a, "retry", S.Get("retry"), X0, by, true);
            Link(g, a, "close2", S.Get("close"), X0 + ButtonWidth(g, S.Get("retry")) + 22, by + 11, 13.5f);
        }

        private void DrawUConfirm(Graphics g, float a)
        {
            float y = 104;
            Kicker(g, a, S.Get("kickerUninstall") + (string.IsNullOrEmpty(Version) ? "" : "  ·  v" + Version), Muted, y);
            y += 30;
            y = Title(g, a, S.Get("uTitle"), y);
            y += 12;
            y = Paragraph(g, a, S.Get("uSub"), y, 330);
            y += 26;
            Toggle(g, a, "data", S.Get("uData"), OptRemoveData, y);
            float by = H - 48 - 42;
            Button(g, a, "remove", S.Get("remove"), X0, by, true);
            Link(g, a, "cancel", S.Get("cancel"), X0 + ButtonWidth(g, S.Get("remove")) + 22, by + 11, 13.5f);
        }

        private void DrawUDone(Graphics g, float a)
        {
            float y = 104;
            Kicker(g, a, S.Get("kickerDone"), Brand, y);
            y += 30;
            y = Title(g, a, S.Get("removed"), y);
            y += 12;
            Paragraph(g, a, S.Get("removedSub"), y);
            float by = H - 48 - 42;
            Button(g, a, "close2", S.Get("close"), X0, by, true);
        }

        // ================================================================== Bausteine

        private void Kicker(Graphics g, float a, string text, Color c, float y)
        {
            using (var f = Mono(11, FontStyle.Bold))
            {
                // leicht gesperrt: Zeichen einzeln mit etwas Abstand
                float x = X0;
                foreach (var ch in text) x += DrawText(g, ch.ToString(), f, Fade(c, a), x, y) + 1.6f;
            }
        }

        private float Title(Graphics g, float a, string text, float y)
        {
            using (var f = UF(34, FontStyle.Bold))
                foreach (var line in text.Split('\n'))
                {
                    DrawText(g, line, f, Fade(Text, a), X0 - 2, y);
                    y += 44;
                }
            return y;
        }

        private float Paragraph(Graphics g, float a, string text, float y, float maxW = 360, int maxLines = 3)
        {
            using (var f = UF(13.5f))
            {
                var lines = new List<string>();
                foreach (var para in (text ?? "").Split('\n'))
                {
                    string cur = "";
                    foreach (var word in para.Split(' '))
                    {
                        var test = cur.Length == 0 ? word : cur + " " + word;
                        if (Measure(g, test, f) > maxW && cur.Length > 0) { lines.Add(cur); cur = word; }
                        else cur = test;
                    }
                    lines.Add(cur);
                }
                foreach (var l in lines.Take(maxLines))
                {
                    DrawText(g, l, f, Fade(Muted, a), X0, y);
                    y += 21;
                }
            }
            return y;
        }

        private void Toggle(Graphics g, float a, string id, string label, bool on, float y)
        {
            var sw = new RectangleF(X0, y, 36, 20);
            bool hov = Hovered == id;
            using (var b = new SolidBrush(Fade(on ? Text : (hov ? Hex("#38383d") : Line), a))) FillRound(g, b, sw, 10);
            using (var k = new SolidBrush(Fade(on ? Bg : Muted, a))) g.FillEllipse(k, on ? sw.Right - 18 : sw.X + 2, y + 2, 16, 16);
            float w;
            using (var f = UF(13.5f)) w = DrawText(g, label, f, Fade(hov ? Text : Hex("#d4d4d8"), a), X0 + 50, y + 0.5f);
            Hits.Add(new KeyValuePair<RectangleF, string>(new RectangleF(X0 - 4, y - 6, 54 + w + 8, 32), id));
        }

        private float ButtonWidth(Graphics g, string text)
        {
            using (var f = UF(14, FontStyle.Bold)) return Math.Max(150, Measure(g, text, f) + 52);
        }

        private void Button(Graphics g, float a, string id, string text, float x, float y, bool primary)
        {
            float w = ButtonWidth(g, text);
            var r = new RectangleF(x, y, w, 42);
            bool hov = Hovered == id, down = Pressed == id;
            var fill = primary ? (down ? Hex("#cfcfd4") : hov ? Color.White : Hex("#f4f4f5")) : (hov ? Hover : Surface);
            if (primary && hov)
                using (var glow = new SolidBrush(Color.FromArgb((int)(28 * a), Brand))) FillRound(g, glow, new RectangleF(x - 4, y - 4, w + 8, 50), 25);
            using (var b = new SolidBrush(Fade(fill, a))) FillRound(g, b, r, 21);
            using (var f = UF(14, FontStyle.Bold))
            {
                float tw = Measure(g, text, f);
                DrawText(g, text, f, Fade(primary ? Bg : Text, a), x + (w - tw) / 2, y + 11);
                // kleiner Pfeil → rechts im Knopf
            }
            Hits.Add(new KeyValuePair<RectangleF, string>(r, id));
        }

        private void Link(Graphics g, float a, string id, string text, float x, float y, float size, Color? color = null)
        {
            bool hov = Hovered == id;
            using (var f = UF(size))
            {
                float w = DrawText(g, text, f, Fade(hov ? Text : (color ?? Muted), a), x, y);
                if (hov) using (var p = new Pen(Fade(color ?? Text, a * 0.6f))) g.DrawLine(p, x, y + size * 1.45f, x + w, y + size * 1.45f);
                Hits.Add(new KeyValuePair<RectangleF, string>(new RectangleF(x - 6, y - 6, w + 12, size * 1.6f + 12), id));
            }
        }

        // ================================================================== Hilfen

        private Font UF(float px, FontStyle st = FontStyle.Regular)
        {
            // fette Variante der Segoe UI Variable heißt eigenständig "Semibold"
            if (st == FontStyle.Bold && _uiFont.StartsWith("Segoe UI"))
            {
                try { var sb = new Font("Segoe UI Semibold", px, FontStyle.Regular, GraphicsUnit.Pixel); if (sb.Name == "Segoe UI Semibold") return sb; sb.Dispose(); } catch { }
            }
            return new Font(_uiFont, px, st, GraphicsUnit.Pixel);
        }

        private Font Mono(float px, FontStyle st = FontStyle.Regular) => new Font(_monoFont, px, st, GraphicsUnit.Pixel);

        private static readonly StringFormat Typo = new StringFormat(StringFormat.GenericTypographic) { FormatFlags = StringFormatFlags.MeasureTrailingSpaces | StringFormatFlags.NoWrap };

        private static float DrawText(Graphics g, string s, Font f, Color c, float x, float y)
        {
            using (var b = new SolidBrush(c)) g.DrawString(s, f, b, x, y, Typo);
            return Measure(g, s, f);
        }

        private static float Measure(Graphics g, string s, Font f) => string.IsNullOrEmpty(s) ? 0 : g.MeasureString(s, f, 10000, Typo).Width;

        private static string Ellipsize(Graphics g, string s, Font f, float maxW)
        {
            if (Measure(g, s, f) <= maxW) return s;
            // Anfang kürzen, das Ende des Pfads ist wichtiger
            for (int cut = 4; cut < s.Length; cut++)
            {
                var t = "…" + s.Substring(cut);
                if (Measure(g, t, f) <= maxW) return t;
            }
            return s;
        }

        private static void FillRound(Graphics g, Brush b, RectangleF r, float rad)
        {
            using (var p = new GraphicsPath())
            {
                float d = Math.Min(rad * 2, Math.Min(r.Width, r.Height));
                if (d <= 0.5f) { g.FillRectangle(b, r); return; }
                p.AddArc(r.X, r.Y, d, d, 180, 90);
                p.AddArc(r.Right - d, r.Y, d, d, 270, 90);
                p.AddArc(r.Right - d, r.Bottom - d, d, d, 0, 90);
                p.AddArc(r.X, r.Bottom - d, d, d, 90, 90);
                p.CloseFigure();
                g.FillPath(b, p);
            }
        }

        private static Color Fade(Color c, float a) => Color.FromArgb((int)(c.A * Math.Max(0, Math.Min(1, a))), c.R, c.G, c.B);

        private static Color Mix(Color a, Color b, double t)
        {
            t = Math.Max(0, Math.Min(1, t));
            return Color.FromArgb((int)(a.R + (b.R - a.R) * t), (int)(a.G + (b.G - a.G) * t), (int)(a.B + (b.B - a.B) * t));
        }

        public static Color Hex(string h) => ColorTranslator.FromHtml(h);

        public string HitAt(PointF p)
        {
            for (int i = Hits.Count - 1; i >= 0; i--) if (Hits[i].Key.Contains(p)) return Hits[i].Value;
            return null;
        }
    }

    /// <summary>Der klassische ASCII-Donut (Torus), als Helligkeitsstufen 0..11 pro Zelle (-1 = leer).</summary>
    internal sealed class Donut
    {
        public const int Cols = 44, Rows = 27;
        private double _a = 0.6, _b = 0.2;
        private readonly int[] _out = new int[Cols * Rows];
        private readonly double[] _z = new double[Cols * Rows];

        public void Step(double dt, double speed)
        {
            _a += dt * 0.9 * speed;
            _b += dt * 0.45 * speed;
        }

        public int[] Frame()
        {
            for (int i = 0; i < _out.Length; i++) { _out[i] = -1; _z[i] = 0; }
            double ca = Math.Cos(_a), sa = Math.Sin(_a), cb = Math.Cos(_b), sb = Math.Sin(_b);
            const double R1 = 1, R2 = 2, K2 = 5;
            double k1 = Cols * K2 * 3 / (8 * (R1 + R2)) * 0.98;
            for (double th = 0; th < 6.283; th += 0.07)
            {
                double ct = Math.Cos(th), st = Math.Sin(th);
                for (double ph = 0; ph < 6.283; ph += 0.02)
                {
                    double cp = Math.Cos(ph), sp = Math.Sin(ph);
                    double cx = R2 + R1 * ct, cy = R1 * st;
                    double x = cx * (cb * cp + sa * sb * sp) - cy * ca * sb;
                    double y = cx * (sb * cp - sa * cb * sp) + cy * ca * cb;
                    double z = K2 + ca * cx * sp + cy * sa;
                    double ooz = 1 / z;
                    int xp = (int)(Cols / 2 + k1 * ooz * x);
                    int yp = (int)(Rows / 2 - k1 * ooz * y * 0.53);
                    double l = cp * ct * sb - ca * ct * sp - sa * st + cb * (ca * st - ct * sa * sp);
                    if (xp < 0 || xp >= Cols || yp < 0 || yp >= Rows) continue;
                    int i = yp * Cols + xp;
                    if (ooz > _z[i])
                    {
                        _z[i] = ooz;
                        _out[i] = l > 0 ? Math.Min(11, (int)(l * 8)) : 0;
                    }
                }
            }
            return _out;
        }
    }
}
