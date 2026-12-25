using System;
using System.Drawing;
using System.IO;
using System.Runtime.InteropServices;
using System.Threading.Tasks;
using System.Windows.Forms;

namespace AsciiLiveSetup
{
    /// <summary>Randloses Fenster, das nur die selbst gezeichnete Oberfläche (Ui) zeigt.</summary>
    internal sealed class SetupForm : Form
    {
        private readonly Installer _inst;
        private readonly Ui _ui = new Ui();
        private readonly Timer _timer = new Timer { Interval = 33 };
        private DateTime _last = DateTime.UtcNow;
        private float _scale = 1;
        private bool _busy;
        private bool _uninstallMode;
        private readonly UpdateJob _job;                 // gesetzt = Update aus der App heraus
        private System.Threading.CancellationTokenSource _cancel;
        private bool _appStopped;

        public SetupForm(Installer inst, bool uninstallMode, UpdateJob job = null)
        {
            _job = job;
            _inst = inst;
            _uninstallMode = uninstallMode;
            Text = uninstallMode ? "AsciiLive – Deinstallation" : "AsciiLive Setup";
            FormBorderStyle = FormBorderStyle.None;
            StartPosition = FormStartPosition.Manual; // Position und Größe setzt ApplyScale
            BackColor = Ui.Bg;
            DoubleBuffered = true;
            KeyPreview = true;
            ShowInTaskbar = true;
            try { Icon = Icon.ExtractAssociatedIcon(inst.ExePath); } catch { }
            SetStyle(ControlStyles.AllPaintingInWmPaint | ControlStyles.OptimizedDoubleBuffer | ControlStyles.UserPaint | ControlStyles.ResizeRedraw, true);

            _ui.Version = inst.Version;
            _ui.IsUpdate = inst.IsUpdate;
            _ui.OptDesktop = inst.DesktopShortcut;
            _ui.OptAutostart = inst.Autostart;
            _ui.Folder = inst.InstallDir;
            if (uninstallMode) _ui.SetPage(Page.UConfirm);
            if (job != null)
            {
                Text = "AsciiLive – Update";
                _ui.UpdateMode = _ui.IsUpdate = true;
                _ui.Version = job.Version;
                _ui.Folder = inst.InstallDir = job.Dir;
                _ui.SetPage(Page.Download);
            }

            _inst.Progress += (p, text) =>
            {
                if (IsDisposed) return;
                BeginInvoke(new Action(() => { _ui.ProgressTarget = p; if (!string.IsNullOrEmpty(text)) _ui.ProgressText = text; }));
            };
            _timer.Tick += (s, e) =>
            {
                var now = DateTime.UtcNow;
                _ui.Tick(Math.Min(0.1, (now - _last).TotalSeconds));
                _last = now;
                Invalidate();
            };
        }

        protected override CreateParams CreateParams
        {
            get
            {
                var cp = base.CreateParams;
                cp.ClassStyle |= 0x20000; // CS_DROPSHADOW
                cp.Style |= 0x00020000;   // WS_MINIMIZEBOX: Minimieren über die Taskleiste
                return cp;
            }
        }

        protected override void OnHandleCreated(EventArgs e)
        {
            base.OnHandleCreated(e);
            ApplyScale(StartDpi());
            try
            {
                int round = 2; // DWMWCP_ROUND (Windows 11)
                DwmSetWindowAttribute(Handle, 33, ref round, 4);
                int dark = 1;
                DwmSetWindowAttribute(Handle, 20, ref dark, 4);
                int border = 0x002E2A2A; // #2a2a2e als COLORREF
                DwmSetWindowAttribute(Handle, 34, ref border, 4);
            }
            catch { /* Windows 10: eckig, mit eigenem Rahmen */ }
        }

        /// <summary>
        /// Echte Skalierung des Monitors, auf dem das Fenster liegt. Control.DeviceDpi meldet unter
        /// .NET Framework ohne zusätzliche Konfiguration immer 96 – deshalb direkt bei Windows fragen.
        /// </summary>
        private int DeviceDpiSafe()
        {
            try { int d = GetDpiForWindow(Handle); if (d > 0) return d; } catch { /* vor Windows 10 1607 */ }
            try { using (var g = CreateGraphics()) return (int)g.DpiX; } catch { return 96; }
        }

        /// <summary>Skalierung des Monitors unter dem Mauszeiger – dort erscheint das Fenster.</summary>
        private int StartDpi()
        {
            try
            {
                var p = Cursor.Position;
                var mon = MonitorFromPoint(new POINT { X = p.X, Y = p.Y }, 2 /* MONITOR_DEFAULTTONEAREST */);
                if (GetDpiForMonitor(mon, 0 /* MDT_EFFECTIVE_DPI */, out uint dx, out _) == 0 && dx > 0) return (int)dx;
            }
            catch { /* Windows 8 und älter */ }
            return DeviceDpiSafe();
        }

        protected override void WndProc(ref Message m)
        {
            base.WndProc(ref m);
            if (m.Msg == 0x02E0) // WM_DPICHANGED: auf einen Monitor mit anderer Skalierung gezogen
                ApplyScale(m.WParam.ToInt32() & 0xFFFF);
        }

        private void ApplyScale(int dpi)
        {
            _scale = dpi / 96f;
            var size = new Size((int)Math.Round(Ui.W * _scale), (int)Math.Round(Ui.H * _scale));
            var center = new Point(Left + Width / 2, Top + Height / 2);
            ClientSize = size;
            if (Visible) Location = new Point(center.X - Width / 2, center.Y - Height / 2);
            else
            {
                var wa = Screen.FromPoint(Cursor.Position).WorkingArea;
                Location = new Point(wa.X + (wa.Width - Width) / 2, wa.Y + (wa.Height - Height) / 2);
            }
        }

        protected override void OnShown(EventArgs e)
        {
            base.OnShown(e);
            _last = DateTime.UtcNow;
            _timer.Start();
            Activate();
            if (_job != null) StartUpdate();
        }

        protected override void OnPaint(PaintEventArgs e) => _ui.Paint(e.Graphics, _scale);

        private PointF Logical(Point p) => new PointF(p.X / _scale, p.Y / _scale);

        protected override void OnMouseMove(MouseEventArgs e)
        {
            base.OnMouseMove(e);
            var id = _ui.HitAt(Logical(e.Location));
            if (id != _ui.Hovered) { _ui.Hovered = id; Invalidate(); }
            Cursor = id != null ? Cursors.Hand : Cursors.Default;
        }

        protected override void OnMouseLeave(EventArgs e)
        {
            base.OnMouseLeave(e);
            _ui.Hovered = null;
            _ui.Pressed = null;
        }

        protected override void OnMouseDown(MouseEventArgs e)
        {
            base.OnMouseDown(e);
            if (e.Button != MouseButtons.Left) return;
            var id = _ui.HitAt(Logical(e.Location));
            if (id == null)
            {
                // überall außerhalb der Bedienelemente lässt sich das Fenster ziehen
                ReleaseCapture();
                SendMessage(Handle, 0xA1 /* WM_NCLBUTTONDOWN */, (IntPtr)2 /* HTCAPTION */, IntPtr.Zero);
                return;
            }
            _ui.Pressed = id;
        }

        protected override void OnMouseUp(MouseEventArgs e)
        {
            base.OnMouseUp(e);
            var id = _ui.HitAt(Logical(e.Location));
            var pressed = _ui.Pressed;
            _ui.Pressed = null;
            if (id != null && id == pressed) Act(id);
        }

        protected override void OnKeyDown(KeyEventArgs e)
        {
            base.OnKeyDown(e);
            if (e.KeyCode == Keys.Enter)
            {
                switch (_ui.Page)
                {
                    case Page.Welcome: Act("primary"); break;
                    case Page.Done: Act(_job != null ? "close2" : "launch"); break;
                    case Page.Error: Act("retry"); break;
                    case Page.UConfirm: Act("remove"); break;
                    case Page.UDone: Act("close2"); break;
                }
            }
            else if (e.KeyCode == Keys.Escape && (!_busy || _ui.Page == Page.Download)) Act("close");
        }

        private void Act(string id)
        {
            switch (id)
            {
                case "min": WindowState = FormWindowState.Minimized; break;
                case "close": case "cancel": case "close2":
                    if (_ui.Page == Page.Download) _cancel?.Cancel();
                    else if (!_busy) Close();
                    break;
                case "desktop": _ui.OptDesktop = !_ui.OptDesktop; break;
                case "autostart": _ui.OptAutostart = !_ui.OptAutostart; break;
                case "data": _ui.OptRemoveData = !_ui.OptRemoveData; break;
                case "folder": PickFolder(); break;
                case "primary": case "retry":
                    if (_job != null) StartUpdate(); else if (_uninstallMode) StartUninstall(); else StartInstall();
                    break;
                case "remove": StartUninstall(); break;
                case "launch":
                    try { _inst.Launch(); } catch { }
                    Close();
                    break;
                case "webview":
                    try { System.Diagnostics.Process.Start("https://developer.microsoft.com/microsoft-edge/webview2/"); } catch { }
                    break;
            }
            Invalidate();
        }

        private void PickFolder()
        {
            using (var dlg = new FolderBrowserDialog { Description = S.Get("pickFolder"), ShowNewFolderButton = true })
            {
                try { dlg.SelectedPath = Path.GetDirectoryName(_ui.Folder); } catch { }
                if (dlg.ShowDialog(this) != DialogResult.OK || string.IsNullOrEmpty(dlg.SelectedPath)) return;
                var p = dlg.SelectedPath.TrimEnd('\\');
                if (!string.Equals(Path.GetFileName(p), Installer.AppName, StringComparison.OrdinalIgnoreCase)) p = Path.Combine(p, Installer.AppName);
                _ui.Folder = p;
            }
        }

        private async void StartInstall()
        {
            if (_busy) return;
            _busy = true;
            _inst.InstallDir = _ui.Folder;
            _inst.DesktopShortcut = _ui.OptDesktop;
            _inst.Autostart = _ui.OptAutostart;
            _ui.Progress = _ui.ProgressTarget = 0;
            _ui.ProgressText = "";
            _ui.SetPage(Page.Progress);
            try
            {
                await Task.Run(() => _inst.Install());
                await Task.Delay(350); // Fortschrittsbalken sichtbar volllaufen lassen
                _ui.WebViewMissing = !Installer.WebView2Installed();
                _ui.SetPage(Page.Done);
            }
            catch (Exception ex)
            {
                _ui.ErrorText = ex.Message;
                _ui.SetPage(Page.Error);
            }
            finally { _busy = false; }
        }

        /// <summary>Update aus der App: laden, prüfen, einspielen, App wieder starten. AsciiLive läuft bis zum Einspielen weiter.</summary>
        private async void StartUpdate()
        {
            if (_busy) return;
            _busy = true;
            _ui.Progress = _ui.ProgressTarget = 0;
            _ui.ProgressText = "";
            _ui.SetPage(Page.Download);
            _cancel = new System.Threading.CancellationTokenSource();
            var ct = _cancel.Token;
            try
            {
                await Task.Run(() => _job.Download((done, total) =>
                {
                    if (total <= 0) return;
                    _ui.ProgressTarget = Math.Min(1, (double)done / total);
                    _ui.ProgressText = (done / 1000000) + " / " + (total / 1000000) + " MB";
                }, ct));
                await Task.Delay(250);
                ct.ThrowIfCancellationRequested();
                _ui.Progress = _ui.ProgressTarget = 0;
                _ui.ProgressText = "";
                _ui.SetPage(Page.Progress);
                await Task.Run(() => { _inst.UsePackage(_job.File, _job.Version); _appStopped = true; _inst.Install(); });
                await Task.Delay(350);
                _job.Cleanup();
                try { _inst.Launch("--tray"); } catch { /* aktualisiert ist es trotzdem */ }
                _appStopped = false;
                _ui.SetPage(Page.Done);
            }
            catch (OperationCanceledException) { _busy = false; Close(); return; }
            catch (Exception ex)
            {
                _ui.ErrorText = ex.Message;
                _ui.SetPage(Page.Error);
                return;
            }
            finally { _busy = false; }
            await Task.Delay(6000);
            if (!IsDisposed) Close();
        }

        private async void StartUninstall()
        {
            if (_busy) return;
            _busy = true;
            _ui.Progress = _ui.ProgressTarget = 0;
            _ui.ProgressText = "";
            _ui.SetPage(Page.UProgress);
            try
            {
                bool data = _ui.OptRemoveData;
                await Task.Run(() => _inst.Uninstall(data));
                await Task.Delay(350);
                _ui.SetPage(Page.UDone);
            }
            catch (Exception ex)
            {
                _ui.ErrorText = ex.Message;
                _ui.SetPage(Page.Error);
            }
            finally { _busy = false; }
        }

        protected override void OnFormClosing(FormClosingEventArgs e)
        {
            if (_busy) { if (_ui.Page == Page.Download) _cancel?.Cancel(); e.Cancel = true; return; }
            base.OnFormClosing(e);
        }

        protected override void OnFormClosed(FormClosedEventArgs e)
        {
            _timer.Stop();
            // Fehler beim Einspielen und Fenster geschlossen: AsciiLive nach Möglichkeit wieder starten
            if (_job != null) { _job.Cleanup(); if (_appStopped) try { _inst.Launch("--tray"); } catch { } }
            if (_uninstallMode && _ui.Page == Page.UDone) _inst.ScheduleSelfDelete();
            base.OnFormClosed(e);
        }

        [DllImport("user32.dll")] private static extern bool ReleaseCapture();
        [DllImport("user32.dll")] private static extern IntPtr SendMessage(IntPtr hWnd, int msg, IntPtr wp, IntPtr lp);
        [DllImport("user32.dll")] private static extern int GetDpiForWindow(IntPtr hwnd);
        [StructLayout(LayoutKind.Sequential)] private struct POINT { public int X, Y; }
        [DllImport("user32.dll")] private static extern IntPtr MonitorFromPoint(POINT pt, uint flags);
        [DllImport("shcore.dll")] private static extern int GetDpiForMonitor(IntPtr hmonitor, int type, out uint dpiX, out uint dpiY);
        [DllImport("dwmapi.dll")] private static extern int DwmSetWindowAttribute(IntPtr hwnd, int attr, ref int value, int size);
    }
}
