//! Monitore, der Platz hinter den Symbolen und die Frage, ob man den Desktop gerade sieht.
use std::collections::HashSet;
use windows::Win32::Foundation::*;
use windows::Win32::Graphics::Dwm::*;
use windows::Win32::Graphics::Gdi::*;
use windows::Win32::System::Power::{GetSystemPowerStatus, SYSTEM_POWER_STATUS};
use windows::Win32::System::Threading::GetCurrentProcessId;
use windows::Win32::UI::HiDpi::{GetDpiForMonitor, MDT_EFFECTIVE_DPI};
use windows::Win32::UI::Input::KeyboardAndMouse::{GetAsyncKeyState, VK_LBUTTON};
use windows::Win32::UI::WindowsAndMessaging::*;
use windows::core::{BOOL, PCWSTR, w};

#[derive(Clone, Copy, PartialEq, Debug)]
pub struct Area { pub x: i32, pub y: i32, pub w: i32, pub h: i32 }
impl Area {
    fn of(r: RECT) -> Area { Area { x: r.left, y: r.top, w: r.right - r.left, h: r.bottom - r.top } }
    pub fn has(&self, x: i32, y: i32) -> bool { x >= self.x && y >= self.y && x < self.x + self.w && y < self.y + self.h }
    fn covers(&self, o: &Area) -> bool { self.x <= o.x && self.y <= o.y && self.x + self.w >= o.x + o.w && self.y + self.h >= o.y + o.h }
}
#[derive(Clone, Debug)]
pub struct Monitor { pub key: String, pub area: Area, pub work: Area, pub primary: bool, pub dpi: f32 }

/// Monitore von links nach rechts
pub fn monitors() -> Vec<Monitor> {
    unsafe extern "system" fn each(m: HMONITOR, _: HDC, _: *mut RECT, p: LPARAM) -> BOOL { unsafe {
        let mut i = MONITORINFOEXW::default(); i.monitorInfo.cbSize = size_of::<MONITORINFOEXW>() as u32;
        if GetMonitorInfoW(m, &mut i as *mut _ as *mut MONITORINFO).as_bool() {
            let n = i.szDevice.iter().position(|c| *c == 0).unwrap_or(32); let (mut dx, mut dy) = (96, 96); let _ = GetDpiForMonitor(m, MDT_EFFECTIVE_DPI, &mut dx, &mut dy);
            (*(p.0 as *mut Vec<Monitor>)).push(Monitor { key: String::from_utf16_lossy(&i.szDevice[..n]), area: Area::of(i.monitorInfo.rcMonitor), work: Area::of(i.monitorInfo.rcWork), primary: i.monitorInfo.dwFlags & 1 != 0, dpi: dx as f32 / 96.0 });
        }
        true.into()
    } }
    let mut v: Vec<Monitor> = vec![]; unsafe { let _ = EnumDisplayMonitors(None, None, Some(each), LPARAM(&mut v as *mut _ as isize)); } v.sort_by_key(|m| (m.area.x, m.area.y));
    // zum Testen: den ersten Monitor in n Streifen teilen, als wären es n Monitore mit 150 % Skalierung
    if let (Some(n), Some(m)) = (super::args("--monitore").and_then(|n| n.parse::<i32>().ok()).filter(|n| *n > 0), v.first().cloned()) { let w = m.area.w / n; v = (0..n).map(|i| { let mut c = m.clone(); c.key = format!("Streifen{i}"); c.area = Area { x: m.area.x + i * w, w, ..m.area }; c.work = Area { x: c.area.x, w, ..m.work }; c.primary = i == 0; c.dpi = 1.5; c }).collect(); }
    v
}
pub fn whole(all: &[Monitor]) -> Area { let x = all.iter().map(|m| m.area.x).min().unwrap_or(0); let y = all.iter().map(|m| m.area.y).min().unwrap_or(0); Area { x, y, w: all.iter().map(|m| m.area.x + m.area.w).max().unwrap_or(1) - x, h: all.iter().map(|m| m.area.y + m.area.h).max().unwrap_or(1) - y } }

/// Wo ein Wallpaper-Fenster hinkommt
#[derive(Clone, Copy, PartialEq, Debug)]
pub struct Place { pub parent: HWND, after: HWND, layered: bool, pub composed: bool, pub kind: &'static str }
unsafe impl Send for Place {}

fn child(p: HWND, class: PCWSTR) -> Option<HWND> { unsafe { FindWindowExW(Some(p), None, class, None).ok().filter(|h| !h.is_invalid()) } }
pub fn alive(h: HWND) -> bool { unsafe { IsWindow(Some(h)).as_bool() } }

/// Bittet den Explorer um die Ebene hinter den Symbolen und sucht sie. `mode` wie in den Einstellungen: auto, classic, raised, raisedLayered.
pub fn find_place(mode: &str) -> Option<Place> { unsafe {
    let how = super::args("--ausgabe").unwrap_or_default(); // nur zum Ausprobieren: plain, dcomp, layered
    let progman = FindWindowW(w!("Progman"), None).ok().filter(|h| !h.is_invalid())?;
    for (a, b) in [(0xD, 1), (0, 0)] { SendMessageTimeoutW(progman, 0x052C, WPARAM(a), LPARAM(b), SMTO_NORMAL, 1000, None); }
    let icons = child(progman, w!("SHELLDLL_DefView")); let mode = mode.to_lowercase();
    // Windows 11 ab 24H2: Symbole und Hintergrund liegen beide unter Progman
    if let Some(v) = icons { if mode.starts_with("raised") || (mode != "classic" && child(progman, w!("WorkerW")).is_some()) { return Some(Place { parent: progman, after: v, layered: mode == "raisedlayered" || how.contains("layered"), composed: !how.contains("plain"), kind: "24H2" }); } }
    unsafe extern "system" fn each(top: HWND, p: LPARAM) -> BOOL { unsafe { if child(top, w!("SHELLDLL_DefView")).is_some() { if let Ok(n) = FindWindowExW(None, Some(top), w!("WorkerW"), None) { if !n.is_invalid() { *(p.0 as *mut HWND) = n; } } } true.into() } }
    let mut worker = HWND::default(); let _ = EnumWindows(Some(each), LPARAM(&mut worker as *mut _ as isize));
    if !worker.is_invalid() { return Some(Place { parent: worker, after: HWND_TOP, layered: false, composed: how.contains("dcomp"), kind: "WorkerW" }); }
    Some(match icons { Some(v) => Place { parent: progman, after: v, layered: false, composed: how.contains("dcomp"), kind: "Progman" }, None => Place { parent: progman, after: HWND_BOTTOM, layered: false, composed: how.contains("dcomp"), kind: "Progman unten" } })
} }
pub fn attach(h: HWND, p: &Place, a: &Area) -> bool { unsafe {
    let st = GetWindowLongPtrW(h, GWL_STYLE) as u32; let st = (st & !(WS_POPUP | WS_CAPTION | WS_THICKFRAME | WS_SYSMENU).0) | (WS_CHILD | WS_VISIBLE | WS_CLIPSIBLINGS | WS_CLIPCHILDREN).0; SetWindowLongPtrW(h, GWL_STYLE, st as isize);
    let ex = GetWindowLongPtrW(h, GWL_EXSTYLE) as u32; let mut ex = (ex & !WS_EX_APPWINDOW.0) | (WS_EX_TOOLWINDOW | WS_EX_NOACTIVATE).0; if p.layered { ex |= WS_EX_LAYERED.0; } SetWindowLongPtrW(h, GWL_EXSTYLE, ex as isize);
    if p.layered { let _ = SetLayeredWindowAttributes(h, COLORREF(0), 255, LWA_ALPHA); }
    restore_parent(p);
    let _ = SetParent(h, Some(p.parent)); reposition(h, p, a); GetParent(h).is_ok_and(|q| q == p.parent)
} }
pub fn reposition(h: HWND, p: &Place, a: &Area) { unsafe { let mut pt = [POINT { x: a.x, y: a.y }]; MapWindowPoints(None, Some(p.parent), &mut pt); let _ = SetWindowPos(h, Some(p.after), pt[0].x, pt[0].y, a.w, a.h, SWP_NOACTIVATE | SWP_SHOWWINDOW | SWP_FRAMECHANGED); } }
pub fn attached(h: HWND, p: &Place) -> bool { alive(p.parent) && alive(h) && unsafe { GetParent(h) }.is_ok_and(|q| q == p.parent) }
/// Die Wallpaper-Ebene kann von außen minimiert werden (Minimize-All-Skripte, Win+D);
/// Kinder werden dann auf den 160x28-Platzhalter zugeschnitten. Aufheben beim Anheften
/// und laufend in watch(), damit die Ebene sich selbst heilt.
pub fn restore_parent(p: &Place) { unsafe { if IsIconic(p.parent).as_bool() { let _ = ShowWindow(p.parent, SW_RESTORE); } } }
/// Das normale Hintergrundbild neu zeichnen lassen, damit nichts von uns stehen bleibt
pub fn refresh_wallpaper() { unsafe { let mut b = [0u16; 1024]; let p = Some(b.as_mut_ptr() as *mut _); if SystemParametersInfoW(SPI_GETDESKWALLPAPER, 1024, p, SYSTEM_PARAMETERS_INFO_UPDATE_FLAGS(0)).is_ok() { let _ = SystemParametersInfoW(SPI_SETDESKWALLPAPER, 0, p, SPIF_SENDCHANGE); } } }

const IGNORED: &[&str] = &["progman", "workerw", "shell_traywnd", "shell_secondarytraywnd", "notifyiconoverflowwindow", "windows.ui.core.corewindow", "xamlexplorerhostislandwindow", "toplevelwindowforoverflowxamlisland", "foregroundstaging", "multitaskingviewframe", "tasklistthumbnailwnd", "shell_inputswitchtoplevelwindow"];
pub fn class(h: HWND) -> String { let mut b = [0u16; 256]; let n = unsafe { GetClassNameW(h, &mut b) }; String::from_utf16_lossy(&b[..n.max(0) as usize]).to_lowercase() }
fn windows() -> Vec<Area> {
    unsafe extern "system" fn each(h: HWND, p: LPARAM) -> BOOL { unsafe {
        if h == GetShellWindow() || !IsWindowVisible(h).as_bool() || IsIconic(h).as_bool() { return true.into(); }
        let mut cloaked = 0i32; if DwmGetWindowAttribute(h, DWMWA_CLOAKED, &mut cloaked as *mut _ as *mut _, 4).is_ok() && cloaked != 0 { return true.into(); }
        let mut pid = 0; GetWindowThreadProcessId(h, Some(&mut pid)); if pid == GetCurrentProcessId() { return true.into(); }
        let ex = GetWindowLongPtrW(h, GWL_EXSTYLE) as u32; if ex & WS_EX_TRANSPARENT.0 != 0 || (ex & WS_EX_TOOLWINDOW.0 != 0 && ex & WS_EX_APPWINDOW.0 == 0) || IGNORED.contains(&class(h).as_str()) { return true.into(); }
        let mut r = RECT::default(); if DwmGetWindowAttribute(h, DWMWA_EXTENDED_FRAME_BOUNDS, &mut r as *mut _ as *mut _, size_of::<RECT>() as u32).is_err() { let _ = GetWindowRect(h, &mut r); }
        let a = Area::of(r); if a.w >= 50 && a.h >= 50 { (*(p.0 as *mut Vec<Area>)).push(a); } true.into()
    } }
    let mut v: Vec<Area> = vec![]; unsafe { let _ = EnumWindows(Some(each), LPARAM(&mut v as *mut _ as isize)); } v
}
/// Monitore, auf denen man das Wallpaper gerade nicht sieht
pub fn hidden(all: &[Monitor], full: bool, covered: bool, battery: bool) -> HashSet<String> {
    let mut p = SYSTEM_POWER_STATUS::default(); if battery && unsafe { GetSystemPowerStatus(&mut p) }.is_ok() && p.ACLineStatus == 0 { return all.iter().map(|m| m.key.clone()).collect(); }
    if !full && !covered { return HashSet::new(); } let wins = windows();
    all.iter().filter(|m| {
        if full && wins.iter().any(|r| r.covers(&m.area)) { return true; } if !covered { return false; }
        // ein Raster aus 32 x 18 Punkten reicht: Ab 96 % gilt der Desktop als verdeckt
        let hit = (0..18).flat_map(|y| (0..32).map(move |x| (x, y))).filter(|(x, y)| { let (px, py) = (m.work.x + (2 * x + 1) * m.work.w / 64, m.work.y + (2 * y + 1) * m.work.h / 36); wins.iter().any(|r| r.has(px, py)) }).count(); hit as f64 >= 576.0 * 0.96
    }).map(|m| m.key.clone()).collect()
}
/// Mauszeiger: Lage, über dem freien Desktop?, gedrückt, kurz angetippt seit der letzten Frage
pub fn mouse() -> (i32, i32, bool, bool, bool) { unsafe {
    let mut p = POINT::default(); let _ = GetCursorPos(&mut p); let k = GetAsyncKeyState(VK_LBUTTON.0 as i32) as u16; let top = GetAncestor(WindowFromPoint(p), GA_ROOT); let c = class(top);
    (p.x, p.y, c == "progman" || c == "workerw", k & 0x8000 != 0, k & 1 != 0)
} }
pub fn screenshot(a: &Area) -> Vec<u8> { unsafe {
    let dc = GetDC(None); let m = CreateCompatibleDC(Some(dc)); let b = CreateCompatibleBitmap(dc, a.w, a.h); let o = SelectObject(m, b.into()); let _ = BitBlt(m, 0, 0, a.w, a.h, Some(dc), a.x, a.y, SRCCOPY); SelectObject(m, o);
    let mut i = BITMAPINFO::default(); i.bmiHeader = BITMAPINFOHEADER { biSize: 40, biWidth: a.w, biHeight: -a.h, biPlanes: 1, biBitCount: 32, ..Default::default() }; let mut d = vec![0u8; (a.w * a.h * 4) as usize]; GetDIBits(m, b, 0, a.h as u32, Some(d.as_mut_ptr() as *mut _), &mut i, DIB_RGB_COLORS);
    let _ = DeleteObject(b.into()); let _ = DeleteDC(m); ReleaseDC(None, dc); for p in d.chunks_exact_mut(4) { p.swap(0, 2); p[3] = 255; } d
} }
/// Aufbau des Desktops in Worten, für das Protokoll
pub fn describe() -> String { unsafe { let Ok(p) = FindWindowW(w!("Progman"), None) else { return "kein Progman (Explorer läuft nicht?)".into() }; let f = |c| child(p, c).is_some(); format!("{} | Progman: Symbole {}, WorkerW {}, Stil {:#x}", find_place("auto").map_or("keiner".into(), |x| format!("{} (DirectComposition {})", x.kind, x.composed)), f(w!("SHELLDLL_DefView")), f(w!("WorkerW")), GetWindowLongPtrW(p, GWL_EXSTYLE)) } }
