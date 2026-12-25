using AsciiLive.Desktop;
using AsciiLive.Settings;
using Microsoft.Win32;

namespace AsciiLive.Updates;

/// <summary>Was der Nutzer im Update-Fenster gewählt hat.</summary>
public enum UpdateChoice { Later, Download, Skip }

/// <summary>
/// Schlichtes Fenster "Update verfügbar" im Stil der Galerie (hell/dunkel wie eingestellt).
/// </summary>
public sealed class UpdateForm : Form
{
    public UpdateChoice Choice { get; private set; } = UpdateChoice.Later;

    private readonly ReleaseInfo _release;
    private readonly bool _dark;
    private int _builtDpi;

    public UpdateForm(ReleaseInfo release, string theme)
    {
        _release = release;
        _dark = IsDark(theme);
        Text = "AsciiLive";
        Icon = Program.AppIcon;
        FormBorderStyle = FormBorderStyle.FixedSingle;
        MaximizeBox = false;
        MinimizeBox = false;
        StartPosition = FormStartPosition.CenterScreen;
        ShowInTaskbar = true;
        // Skaliert wird von Hand (S und F): Die automatische Skalierung vergrößert bei im Code gebauten Fenstern
        // nur die Schrift, nicht die festen Maße. Dadurch war das Fenster bei 150 oder 200 % viel zu klein.
        AutoScaleMode = AutoScaleMode.None;
        ClientSize = new Size(S(Wide), S(300));

        Load += (_, _) =>
        {
            Build();
            int on = _dark ? 1 : 0;
            NativeMethods.DwmSetWindowAttribute(Handle, 20, ref on, sizeof(int));
            int caption = _dark ? 0x001B1818 : 0x00FAFAFA;
            NativeMethods.DwmSetWindowAttribute(Handle, 35, ref caption, sizeof(int));
        };
        Shown += (_, _) => { TopMost = true; Activate(); TopMost = false; (AcceptButton as Control)?.Focus(); };
    }

    private const int Wide = 540, Inner = Wide - 56; // Maße bei 100 %
    /// <summary>Maß bei 100 % in Pixel des aktuellen Monitors</summary>
    private int S(double v) => (int)Math.Round(v * DeviceDpi / 96.0);
    /// <summary>Schrift in fester Pixelgröße, damit Windows sie nicht ein zweites Mal vergrößert</summary>
    private Font F(string family, double points) => new(family, (float)(points * DeviceDpi / 72.0), GraphicsUnit.Pixel);

    /// <summary>Auf einen Monitor mit anderer Skalierung gezogen: neu aufbauen</summary>
    protected override void OnDpiChanged(DpiChangedEventArgs e)
    {
        e.Cancel = true;
        base.OnDpiChanged(e);
        if (IsHandleCreated) BeginInvoke(new Action(() => { if (!IsDisposed && _builtDpi != 0 && _builtDpi != DeviceDpi) Build(); }));
    }

    private void Build()
    {
        bool dark = _dark;
        var release = _release;
        var bg = dark ? Color.FromArgb(24, 24, 27) : Color.FromArgb(250, 250, 250);
        var panel = dark ? Color.FromArgb(35, 35, 39) : Color.FromArgb(240, 240, 242);
        var text = dark ? Color.FromArgb(236, 236, 238) : Color.FromArgb(24, 24, 27);
        var muted = dark ? Color.FromArgb(150, 150, 158) : Color.FromArgb(105, 105, 112);
        var line = dark ? Color.FromArgb(52, 52, 58) : Color.FromArgb(222, 222, 226);

        _builtDpi = DeviceDpi;
        SuspendLayout();
        foreach (var old in Controls.Cast<Control>().ToArray()) { Controls.Remove(old); old.Dispose(); }
        BackColor = bg;
        ForeColor = text;
        Font = F("Segoe UI", 10.5);
        Padding = new Padding(S(28), S(24), S(28), S(24));

        var layout = new TableLayoutPanel
        {
            Dock = DockStyle.Fill, ColumnCount = 1, AutoSize = true, AutoSizeMode = AutoSizeMode.GrowAndShrink, BackColor = bg,
        };

        var title = new Label { Text = Loc.Get("updateTitle"), Font = F("Segoe UI Semibold", 16), AutoSize = true, ForeColor = text, Margin = new Padding(0, 0, 0, S(6)) };
        var sub = new Label
        {
            Text = Loc.Get("updateText", release.Version.ToString(3), UpdateChecker.Current.ToString(3)),
            AutoSize = true, MaximumSize = new Size(S(Inner), 0), ForeColor = muted, Margin = new Padding(0, 0, 0, S(18)),
        };
        layout.Controls.Add(title);
        layout.Controls.Add(sub);

        if (!string.IsNullOrWhiteSpace(release.Notes))
        {
            var notesLabel = new Label { Text = Loc.Get("updateNotes"), AutoSize = true, ForeColor = text, Font = F("Segoe UI Semibold", 10.5), Margin = new Padding(0, 0, 0, S(8)) };
            var notes = new TextBox
            {
                Text = Clean(release.Notes), Multiline = true, ReadOnly = true, ScrollBars = ScrollBars.Vertical,
                BorderStyle = BorderStyle.None, BackColor = panel, ForeColor = text, Width = S(Inner - 24), Height = S(196),
                Margin = new Padding(0), TabStop = false,
            };
            var box = new Panel { BackColor = panel, Width = S(Inner), Height = S(220), Margin = new Padding(0, 0, 0, S(22)) };
            box.Controls.Add(notes);
            notes.Location = new Point(S(12), S(12));
            layout.Controls.Add(notesLabel);
            layout.Controls.Add(box);
        }

        // Knopfleiste: links "Überspringen", rechts "Später" und "Jetzt aktualisieren" (ZIP-Version: "Herunterladen")
        var bar = new TableLayoutPanel { ColumnCount = 3, AutoSize = true, MinimumSize = new Size(S(Inner), 0), MaximumSize = new Size(S(Inner), 0), BackColor = bg, Margin = new Padding(0) };
        bar.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 100));
        bar.ColumnStyles.Add(new ColumnStyle(SizeType.AutoSize));
        bar.ColumnStyles.Add(new ColumnStyle(SizeType.AutoSize));

        var skip = new LinkLabel
        {
            Text = Loc.Get("updateSkip"), AutoSize = true, LinkColor = muted, ActiveLinkColor = text, VisitedLinkColor = muted,
            LinkBehavior = LinkBehavior.HoverUnderline, Anchor = AnchorStyles.Left, Margin = new Padding(0, S(4), S(8), 0),
        };
        skip.LinkClicked += (_, _) => Close(UpdateChoice.Skip);

        var later = MakeButton(Loc.Get("updateLater"), panel, text, line);
        later.Click += (_, _) => Close(UpdateChoice.Later);
        var download = MakeButton(Loc.Get(UpdateChecker.CanSelfUpdate(release) ? "updateNow" : "updateDownload"), dark ? Color.FromArgb(244, 244, 245) : Color.FromArgb(24, 24, 27), dark ? Color.FromArgb(15, 15, 16) : Color.White, Color.Transparent);
        download.Font = F("Segoe UI Semibold", 10.5);
        download.Click += (_, _) => Close(UpdateChoice.Download);
        download.Margin = new Padding(S(8), 0, 0, 0);

        bar.Controls.Add(skip, 0, 0);
        bar.Controls.Add(later, 1, 0);
        bar.Controls.Add(download, 2, 0);
        layout.Controls.Add(bar);

        Controls.Add(layout);
        AcceptButton = download;
        CancelButton = later;

        ResumeLayout(true);

        // Höhe an den Inhalt anpassen und auf dem Monitor zentrieren
        ClientSize = new Size(S(Wide), layout.GetPreferredSize(new Size(S(Inner), 0)).Height + Padding.Vertical);
        var area = Screen.FromControl(this).WorkingArea;
        Location = new Point(area.X + Math.Max(0, (area.Width - Width) / 2), area.Y + Math.Max(0, (area.Height - Height) / 2));
        download.Focus();
    }

    private void Close(UpdateChoice choice)
    {
        Choice = choice;
        Close();
    }

    private Button MakeButton(string text, Color back, Color fore, Color border)
    {
        var b = new Button
        {
            Text = text, AutoSize = true, AutoSizeMode = AutoSizeMode.GrowAndShrink, FlatStyle = FlatStyle.Flat,
            BackColor = back, ForeColor = fore, Padding = new Padding(S(14), S(5), S(14), S(5)), Cursor = Cursors.Hand,
        };
        b.FlatAppearance.BorderSize = border == Color.Transparent ? 0 : 1;
        if (border != Color.Transparent) b.FlatAppearance.BorderColor = border;
        b.FlatAppearance.MouseOverBackColor = ControlPaint.Light(back, 0.12f);
        b.FlatAppearance.MouseDownBackColor = ControlPaint.Dark(back, 0.05f);
        return b;
    }

    /// <summary>Markdown der Release-Beschreibung grob lesbar machen.</summary>
    private static string Clean(string md)
    {
        var lines = md.Replace("\r\n", "\n").Split('\n').Select(l =>
        {
            var s = l.TrimEnd();
            s = s.TrimStart('#').TrimStart();
            if (s.StartsWith("- ") || s.StartsWith("* ")) s = "•  " + s[2..];
            return s.Replace("**", "").Replace("`", "");
        });
        var text = string.Join("\r\n", lines).Trim();
        return text.Length > 2000 ? text[..2000] + " …" : text;
    }

    /// <summary>Dunkles Design? "system" folgt der Windows-Einstellung für Apps.</summary>
    public static bool IsDark(string theme)
    {
        if (theme == "dark") return true;
        if (theme == "light") return false;
        try
        {
            using var key = Registry.CurrentUser.OpenSubKey(@"Software\Microsoft\Windows\CurrentVersion\Themes\Personalize");
            return key?.GetValue("AppsUseLightTheme") is int v && v == 0;
        }
        catch { return true; }
    }
}
