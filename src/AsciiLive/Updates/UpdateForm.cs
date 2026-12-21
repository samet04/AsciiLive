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

    public UpdateForm(ReleaseInfo release, string theme)
    {
        bool dark = IsDark(theme);
        var bg = dark ? Color.FromArgb(24, 24, 27) : Color.FromArgb(250, 250, 250);
        var panel = dark ? Color.FromArgb(35, 35, 39) : Color.FromArgb(240, 240, 242);
        var text = dark ? Color.FromArgb(236, 236, 238) : Color.FromArgb(24, 24, 27);
        var muted = dark ? Color.FromArgb(150, 150, 158) : Color.FromArgb(105, 105, 112);
        var line = dark ? Color.FromArgb(52, 52, 58) : Color.FromArgb(222, 222, 226);

        Text = "AsciiLive";
        Icon = Program.AppIcon;
        FormBorderStyle = FormBorderStyle.FixedSingle;
        MaximizeBox = false;
        MinimizeBox = false;
        StartPosition = FormStartPosition.CenterScreen;
        ShowInTaskbar = true;
        BackColor = bg;
        ForeColor = text;
        Font = new Font("Segoe UI", 10f);
        AutoScaleMode = AutoScaleMode.Dpi;
        ClientSize = new Size(460, 10);
        Padding = new Padding(24, 22, 24, 20);

        var layout = new TableLayoutPanel
        {
            Dock = DockStyle.Fill, ColumnCount = 1, AutoSize = true, AutoSizeMode = AutoSizeMode.GrowAndShrink, BackColor = bg,
        };

        var title = new Label { Text = Loc.Get("updateTitle"), Font = new Font("Segoe UI Semibold", 14f), AutoSize = true, ForeColor = text, Margin = new Padding(0, 0, 0, 4) };
        var sub = new Label
        {
            Text = Loc.Get("updateText", release.Version.ToString(3), UpdateChecker.Current.ToString(3)),
            AutoSize = true, MaximumSize = new Size(412, 0), ForeColor = muted, Margin = new Padding(0, 0, 0, 14),
        };
        layout.Controls.Add(title);
        layout.Controls.Add(sub);

        if (!string.IsNullOrWhiteSpace(release.Notes))
        {
            var notesLabel = new Label { Text = Loc.Get("updateNotes"), AutoSize = true, ForeColor = text, Font = new Font("Segoe UI Semibold", 9.5f), Margin = new Padding(0, 0, 0, 6) };
            var notes = new TextBox
            {
                Text = Clean(release.Notes), Multiline = true, ReadOnly = true, ScrollBars = ScrollBars.Vertical,
                BorderStyle = BorderStyle.None, BackColor = panel, ForeColor = text, Width = 396, Height = 120,
                Margin = new Padding(0), TabStop = false,
            };
            var box = new Panel { BackColor = panel, Padding = new Padding(8), Width = 412, Height = 136, Margin = new Padding(0, 0, 0, 18) };
            box.Controls.Add(notes);
            notes.Location = new Point(8, 8);
            layout.Controls.Add(notesLabel);
            layout.Controls.Add(box);
        }

        // Knopfleiste: links "Überspringen", rechts "Später" und "Herunterladen"
        var bar = new TableLayoutPanel { ColumnCount = 3, AutoSize = true, Width = 412, BackColor = bg, Margin = new Padding(0) };
        bar.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 100));
        bar.ColumnStyles.Add(new ColumnStyle(SizeType.AutoSize));
        bar.ColumnStyles.Add(new ColumnStyle(SizeType.AutoSize));

        var skip = new LinkLabel
        {
            Text = Loc.Get("updateSkip"), AutoSize = true, LinkColor = muted, ActiveLinkColor = text, VisitedLinkColor = muted,
            LinkBehavior = LinkBehavior.HoverUnderline, Anchor = AnchorStyles.Left, Margin = new Padding(0, 8, 8, 0),
        };
        skip.LinkClicked += (_, _) => Close(UpdateChoice.Skip);

        var later = MakeButton(Loc.Get("updateLater"), panel, text, line);
        later.Click += (_, _) => Close(UpdateChoice.Later);
        var download = MakeButton(Loc.Get("updateDownload"), dark ? Color.FromArgb(244, 244, 245) : Color.FromArgb(24, 24, 27), dark ? Color.FromArgb(15, 15, 16) : Color.White, Color.Transparent);
        download.Font = new Font("Segoe UI Semibold", 10f);
        download.Click += (_, _) => Close(UpdateChoice.Download);
        download.Margin = new Padding(8, 0, 0, 0);

        bar.Controls.Add(skip, 0, 0);
        bar.Controls.Add(later, 1, 0);
        bar.Controls.Add(download, 2, 0);
        layout.Controls.Add(bar);

        Controls.Add(layout);
        AcceptButton = download;
        CancelButton = later;

        Load += (_, _) =>
        {
            // Höhe an den Inhalt anpassen, Titelleiste passend färben
            ClientSize = new Size(ClientSize.Width, layout.PreferredSize.Height + Padding.Vertical);
            int on = dark ? 1 : 0;
            NativeMethods.DwmSetWindowAttribute(Handle, 20, ref on, sizeof(int));
            int caption = dark ? 0x001B1818 : 0x00FAFAFA;
            NativeMethods.DwmSetWindowAttribute(Handle, 35, ref caption, sizeof(int));
        };
        Shown += (_, _) => { TopMost = true; Activate(); TopMost = false; download.Focus(); };
    }

    private void Close(UpdateChoice choice)
    {
        Choice = choice;
        Close();
    }

    private static Button MakeButton(string text, Color back, Color fore, Color border)
    {
        var b = new Button
        {
            Text = text, AutoSize = true, AutoSizeMode = AutoSizeMode.GrowAndShrink, FlatStyle = FlatStyle.Flat,
            BackColor = back, ForeColor = fore, Padding = new Padding(14, 5, 14, 5), Cursor = Cursors.Hand,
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
