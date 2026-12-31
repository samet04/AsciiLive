//! Herz der Windows-App: Infobereich, ein Wallpaper pro Monitor, Galerie, Einstellungen. Spricht mit der Galerie dieselben Nachrichten wie die .NET-App.
pub mod desktop;
mod importer;
mod rust;
mod saver;
mod selftest;
pub mod sys;
mod web;

use crate::engine::{self, Event, Msg, Options, Scene};
use crate::library::{self, Dirs, Wallpaper};
use crate::settings::{self, Settings};
use crate::texts::{self, t, t1};
use desktop::{Area, Monitor, Place};
use serde_json::{Map, Value, json};
use std::cell::Cell;
use std::collections::{HashMap, HashSet};
use std::path::PathBuf;
use std::time::{Instant, SystemTime, UNIX_EPOCH};
use rust::RustHost;
use web::{Kind, Web};
use windows::Win32::Foundation::*;
use windows::Win32::Graphics::Dwm::*;
use windows::Win32::Graphics::Gdi::*;
use windows::Win32::System::Com::{COINIT_APARTMENTTHREADED, CoInitializeEx};
use windows::Win32::System::LibraryLoader::GetModuleHandleW;
use windows::Win32::System::Threading::*;
use windows::Win32::UI::Controls::Dialogs::*;
use windows::Win32::UI::HiDpi::*;
use windows::Win32::UI::Input::KeyboardAndMouse::*;
use windows::Win32::UI::Shell::*;
use windows::Win32::UI::WindowsAndMessaging::*;
use windows::core::{PCWSTR, PWSTR, w};

pub fn wide(s: &str) -> Vec<u16> { s.encode_utf16().chain([0]).collect() }
/// Laeuft das Wallpaper im nativen Rust-Motor? „off“ nie, „on“ immer wenn vorhanden,
/// „auto“ (und alles Unbekannte) nur fuer ausdruecklich native Kennungen (rust/...).
pub fn choose_native(id: &str, mode: &str, available: bool) -> bool {
    match mode { "off" => false, "on" => available, _ => available && id.starts_with("rust/") }
}
const REPO: &str = "https://github.com/Tonttis/AsciiLive";
const SPAN: &str = "*";
const ORDER: &[&str] = &["Aufwendig (3D)", "Spiele", "Zeichnungen", "Landschaften", "Gemütlich", "Japan", "Stadt & Sci-Fi", "Natur", "Terminal", "Festlich", "Live & Interaktiv", "Maus-Interaktiv", "Animationen", "Community", "Eigene Videos", "Eigene Fotos", "Eigene"];
const WM_TRAY: u32 = WM_APP + 1; const WM_CALL: u32 = WM_APP + 2;
#[derive(Clone, Copy)] #[repr(usize)]
enum T { Watch = 1, Audio, Mouse, System, Media, Minute, Playlist, Phase, Perf, Update, Display, Retire, Lock }

thread_local! { static APP: Cell<*mut App> = const { Cell::new(std::ptr::null_mut()) }; }
static MAIN: std::sync::atomic::AtomicIsize = std::sync::atomic::AtomicIsize::new(0);
/// Nur vom Hauptthread aus; lebt bis zum Programmende.
pub fn app() -> &'static mut App { unsafe { &mut *APP.with(|a| a.get()) } }
type Job = Box<dyn FnOnce(&mut App) + Send>;
/// Im Hauptthread ausführen, von überall her
pub fn post(f: impl FnOnce(&mut App) + Send + 'static) { let p = Box::into_raw(Box::new(Box::new(f) as Job)); let h = HWND(MAIN.load(std::sync::atomic::Ordering::Relaxed) as *mut _); if unsafe { PostMessageW(Some(h), WM_CALL, WPARAM(0), LPARAM(p as isize)) }.is_err() { drop(unsafe { Box::from_raw(p) }); } }
use crate::support::{self, debug, error, log};
fn now_ms() -> i64 { SystemTime::now().duration_since(UNIX_EPOCH).map_or(0, |d| d.as_millis() as i64) }

enum View { Native(Scene), Rust(RustHost), Web(Web) }
struct Host { hwnd: HWND, area: Area, primary: bool, dpi: f32, id: String, url: String, view: Option<View>, paused: bool, loaded: bool, place: Option<Place>, last_mouse: String, tries: u32 }
#[derive(Clone)]
struct Slot { key: String, area: Area, work: Area, primary: bool, dpi: f32 }
#[derive(Default)]
struct Pomodoro { sum: i64, at: i64, phase: i64 }
impl Pomodoro { fn ms(&self) -> i64 { self.sum + if self.at > 0 { now_ms() - self.at } else { 0 } } }

pub struct App {
    pub s: Settings, pub dirs: Dirs, lib: Vec<Wallpaper>, main: HWND, hosts: HashMap<String, Host>, retired: Vec<Host>, hidden: HashSet<String>, gallery: Option<(HWND, Web)>, exiting: bool, warned: bool,
    audio: sys::Audio, stats: sys::Stats, perf: sys::Perf, media_busy: bool, media_key: String, pomo: Pomodoro, focus_phase: i64, weather: Option<String>, weather_at: Option<Instant>, weather_busy: bool, is_day: Option<bool>, located: Option<Instant>, locating: bool,
    hotkeys: HashMap<i32, String>, hotkey_ok: Map<String, Value>, timers: HashSet<usize>, tray_msg: u32, clip: Option<(PathBuf, std::fs::File)>, checking: bool, busy: bool, test: bool, begun: Instant,
}

// ================================================================== Fenster und Start
unsafe extern "system" fn main_proc(h: HWND, m: u32, wp: WPARAM, lp: LPARAM) -> LRESULT { unsafe {
    if APP.with(|a| a.get()).is_null() { return DefWindowProcW(h, m, wp, lp); }
    match m {
        WM_CALL => { let f = Box::from_raw(lp.0 as *mut Job); f(app()); }
        WM_TIMER => app().tick(wp.0),
        WM_TRAY => match lp.0 as u32 & 0xffff { WM_LBUTTONUP => app().show_gallery(), WM_RBUTTONUP | WM_CONTEXTMENU => app().menu(), _ => {} },
        WM_HOTKEY => { if let Some(a) = app().hotkeys.get(&(wp.0 as i32)).cloned() { app().action(&a); } }
        WM_DISPLAYCHANGE => app().timer(T::Display, 1200),
        WM_SETTINGCHANGE | WM_DWMCOLORIZATIONCOLORCHANGED => { if app().s.s("colorTheme") == "accent" && !app().exiting { app().sync(false); } }
        WM_ENDSESSION => { if wp.0 != 0 { app().s.save(); } }
        WM_DESTROY => PostQuitMessage(0),
        _ if m == app().tray_msg && m != 0 => { app().tray(NIM_ADD); app().timer(T::Display, 1200); } // Explorer neu gestartet
        _ => return DefWindowProcW(h, m, wp, lp),
    }
    LRESULT(0)
} }
unsafe extern "system" fn view_proc(h: HWND, m: u32, wp: WPARAM, lp: LPARAM) -> LRESULT { unsafe {
    match m { WM_ERASEBKGND => return LRESULT(1), WM_PAINT => { let _ = ValidateRect(Some(h), None); return LRESULT(0); } WM_CLOSE => { post(|a| a.exit()); return LRESULT(0); }
        WM_SIZE => { if !APP.with(|a| a.get()).is_null() { let (w, he) = ((lp.0 & 0xffff) as i32, (lp.0 >> 16 & 0xffff) as i32); if w > 0 && he > 0 { if let Some(x) = app().hosts.values().find(|x| x.hwnd == h) { match &x.view { Some(View::Native(s)) => s.send(Msg::Size(w, he, x.dpi)), Some(View::Rust(r)) => r.resize(w, he, x.dpi), Some(View::Web(v)) => v.resize(w, he), None => {} } } } } } _ => {} }
    DefWindowProcW(h, m, wp, lp)
} }
unsafe extern "system" fn gallery_proc(h: HWND, m: u32, wp: WPARAM, lp: LPARAM) -> LRESULT { unsafe {
    if APP.with(|a| a.get()).is_null() { return DefWindowProcW(h, m, wp, lp); }
    match m {
        WM_SIZE => { if let Some((_, v)) = &app().gallery { v.show(wp.0 != 1); v.resize((lp.0 & 0xffff) as i32, (lp.0 >> 16 & 0xffff) as i32); } }
        WM_GETMINMAXINFO => { let i = &mut *(lp.0 as *mut MINMAXINFO); let k = GetDpiForWindow(h).max(96) as i32; i.ptMinTrackSize = POINT { x: 960 * k / 96, y: 600 * k / 96 }; }
        WM_DPICHANGED => { let r = &*(lp.0 as *const RECT); let _ = SetWindowPos(h, None, r.left, r.top, r.right - r.left, r.bottom - r.top, SWP_NOZORDER | SWP_NOACTIVATE); }
        WM_DESTROY => { let a = app(); a.stop_timer(T::Perf); a.gallery = None; a.apply_hotkeys(false); }
        _ => return DefWindowProcW(h, m, wp, lp),
    }
    LRESULT(0)
} }
fn class(name: PCWSTR, proc: WNDPROC, back: u32) { unsafe { let i = GetModuleHandleW(None).unwrap_or_default(); let c = WNDCLASSEXW { cbSize: size_of::<WNDCLASSEXW>() as u32, lpfnWndProc: proc, hInstance: i.into(), hIcon: LoadIconW(Some(i.into()), PCWSTR(1 as *const u16)).unwrap_or_default(), hCursor: LoadCursorW(None, IDC_ARROW).unwrap_or_default(), hbrBackground: CreateSolidBrush(COLORREF(back)), lpszClassName: name, ..Default::default() }; RegisterClassExW(&c); } }
fn message(text: &str, kind: MESSAGEBOX_STYLE) -> MESSAGEBOX_RESULT { unsafe { MessageBoxW(APP.with(|a| a.get()).as_ref().and_then(|a| a.gallery.as_ref().map(|g| g.0)), PCWSTR(wide(text).as_ptr()), w!("ascii live"), kind) } }
fn open(target: &str) { unsafe { ShellExecuteW(None, w!("open"), PCWSTR(wide(target).as_ptr()), None, None, SW_SHOWNORMAL); } }
fn folder(id: &windows::core::GUID) -> PathBuf { unsafe { SHGetKnownFolderPath(id, KF_FLAG_DEFAULT, None).ok().and_then(|p| { let s = p.to_string().ok(); windows::Win32::System::Com::CoTaskMemFree(Some(p.0 as *const _)); s }).map(PathBuf::from).unwrap_or_default() } }
fn args(k: &str) -> Option<String> { let a: Vec<String> = std::env::args().collect(); a.iter().position(|x| x == k).map(|i| a.get(i + 1).cloned().unwrap_or_default()) }

pub fn dirs() -> Dirs {
    let exe = std::env::current_exe().ok().and_then(|p| p.parent().map(PathBuf::from)).unwrap_or_default(); let own = args("--data").map(PathBuf::from); // eigene Daten, z. B. für Tests
    let (docs, data, cache) = match &own { Some(d) => (d.clone(), d.clone(), d.clone()), None => (folder(&FOLDERID_Documents).join("AsciiLive"), folder(&FOLDERID_RoamingAppData).join("AsciiLive"), folder(&FOLDERID_LocalAppData).join("AsciiLive")) };
    Dirs { builtin: exe.join("wallpapers"), ui: exe.join("ui"), user: docs.join("wallpapers"), community: docs.join("community"), data, cache }
}

pub fn run() { unsafe {
    let _ = SetProcessDpiAwarenessContext(DPI_AWARENESS_CONTEXT_PER_MONITOR_AWARE_V2); let _ = CoInitializeEx(None, COINIT_APARTMENTTHREADED); if saver::handle_args() { return; } if args("--neustart").is_some() { std::thread::sleep(std::time::Duration::from_secs(4)); }
    let dirs = dirs(); let _ = std::fs::create_dir_all(&dirs.data); let _ = std::fs::create_dir_all(&dirs.cache); 
    let test = args("--data").is_some(); let name = |n: &str| wide(&format!("AsciiLive.{n}{}", if test { ".Test" } else { "" }));
    // Läuft diese Fassung schon, zeigt sie ihre Galerie. Läuft noch die .NET-App, wird sie gebeten, sich zu beenden.
    let mine = CreateMutexW(None, true, PCWSTR(name("Rust").as_ptr())); if GetLastError() == ERROR_ALREADY_EXISTS { if let Ok(e) = OpenEventW(EVENT_MODIFY_STATE, false, PCWSTR(name(if args("--exit").is_some() { "Exit" } else { "ShowGallery" }).as_ptr())) { let _ = SetEvent(e); } return; } if args("--exit").is_some() { return; }
    if let Ok(e) = OpenEventW(EVENT_MODIFY_STATE, false, PCWSTR(name("Exit").as_ptr())) { let _ = SetEvent(e); let _ = CloseHandle(e); std::thread::sleep(std::time::Duration::from_millis(2500)); }
    let single = CreateMutexW(None, true, PCWSTR(name("SingleInstance").as_ptr())); std::mem::forget((mine, single));
    let s = Settings::load(dirs.data.join("settings.json")); let clean = support::open(dirs.data.join("logs"), s.b("debugLog") || env!("CARGO_PKG_VERSION").contains("preview") || std::env::args().any(|a| a == "--debug")); sys::watch_crashes(); if !clean { error("beim letzten Mal nicht ordentlich beendet"); }
    engine::init();
    class(w!("AsciiLive.Main"), Some(main_proc), 0); class(w!("AsciiLive.View"), Some(view_proc), 0); class(w!("AsciiLive.Gallery"), Some(gallery_proc), 0x100f0f);
    let main = CreateWindowExW(WS_EX_TOOLWINDOW, w!("AsciiLive.Main"), w!("ascii live"), WS_POPUP, 0, 0, 0, 0, None, None, None, None).unwrap(); MAIN.store(main.0 as isize, std::sync::atomic::Ordering::Relaxed);
    texts::set(s.s("language"), &sys::language()); let lib = library::scan(&dirs);
    let a = Box::leak(Box::new(App { s, dirs, lib, main, hosts: HashMap::new(), retired: vec![], hidden: HashSet::new(), gallery: None, exiting: false, warned: false, audio: Default::default(), stats: Default::default(), perf: Default::default(), media_busy: false, media_key: String::new(), pomo: Default::default(), focus_phase: 0, weather: None, weather_at: None, weather_busy: false, is_day: None, located: None, locating: false, hotkeys: HashMap::new(), hotkey_ok: Map::new(), timers: HashSet::new(), tray_msg: RegisterWindowMessageW(w!("TaskbarCreated")), clip: None, checking: false, busy: false, test, begun: Instant::now() })); APP.with(|p| p.set(a));
    for (n, exit) in [("ShowGallery", false), ("Exit", true)] { let e = CreateEventW(None, false, false, PCWSTR(name(n).as_ptr())).unwrap().0 as isize; std::thread::spawn(move || loop { WaitForSingleObject(HANDLE(e as *mut _), INFINITE); post(move |a| if exit { a.exit() } else { a.show_gallery() }); }); }
    a.start(); if let Some(d) = args("--selftest") { selftest::start(PathBuf::from(d)); } let mut m = MSG::default(); while GetMessageW(&mut m, None, 0, 0).as_bool() { let _ = TranslateMessage(&m); DispatchMessageW(&m); }
} }

impl App {
    fn start(&mut self) {
        match engine::egl() { Ok(e) => log(&format!("ascii live {} | {}", env!("CARGO_PKG_VERSION"), e.info)), Err(e) => { error(&e); message(&(t("noGraphics") + &e), MB_ICONERROR); } }
        sys::queue_server(self.dirs.builtin.clone());
        if self.s.get("values")["builtin/beosound"]["queue"] == true { let dir = std::env::current_exe().ok().and_then(|p| p.parent().map(std::path::PathBuf::from)).unwrap_or_default(); std::thread::spawn(move || { let r = sys::spicetify_setup(&dir, false); if r == "installing" { post(move |a| a.toast(&t("bridgeInstall"))); } }); }
        for l in self.facts().lines() { log(l); }
        if !self.test { saver::refresh(); } self.tray(NIM_ADD); self.apply_hotkeys(false); self.timer(T::Watch, 1000); self.timer(T::Minute, 20000);
        let p = self.s.get("playlist").clone(); if p["enabled"] == true && p["interval"].as_i64().unwrap_or(0) <= 0 && self.items().len() > 1 { self.step(1, true); }
        self.restart_playlist(); self.day_night(false, false); self.sync(false); self.locate(false); let f = self.s.get("focus").clone(); self.set_focus(f); self.update_weather(false); if self.s.b("checkUpdates") && !self.test { self.timer(T::Update, 15000); }
        if self.s.first || !std::env::args().any(|a| a == "--tray") { self.show_gallery(); } if self.s.first { self.s.save(); }
    }
    pub fn exit(&mut self) {
        if self.exiting { return; } self.exiting = true; self.s.save(); for t in self.timers.drain() { unsafe { let _ = KillTimer(Some(self.main), t); } } self.audio.stop(); self.apply_hotkeys(true);
        if let Some((h, _)) = &self.gallery { let h = *h; unsafe { let _ = DestroyWindow(h); } } let had = !self.hosts.is_empty(); for (_, h) in std::mem::take(&mut self.hosts) { Self::close(h); } for h in std::mem::take(&mut self.retired) { Self::close(h); }
        if had { desktop::refresh_wallpaper(); } self.tray(NIM_DELETE); unsafe { support::close(); let _ = DestroyWindow(self.main); }
    }
    fn timer(&mut self, k: T, ms: u32) { self.timers.insert(k as usize); unsafe { SetTimer(Some(self.main), k as usize, ms, None); } }
    fn stop_timer(&mut self, k: T) { if self.timers.remove(&(k as usize)) { unsafe { let _ = KillTimer(Some(self.main), k as usize); } } }
    fn turn(&mut self, k: T, on: bool, ms: u32) -> bool { let is = self.timers.contains(&(k as usize)); if on && !is { self.timer(k, ms); } else if !on && is { self.stop_timer(k); } on != is }
    fn tick(&mut self, id: usize) {
        if self.exiting { return; } let is = |k: T| k as usize == id;
        if is(T::Watch) { self.watch(); } else if is(T::Audio) { let m = self.audio.read(); self.send(&m, |a, h| a.wants_audio(h)); } else if is(T::Mouse) { self.pump_mouse(); } else if is(T::System) { let m = self.stats.read(); self.send(&m, |a, h| a.tile(h, "systemTile")); }
        else if is(T::Media) { self.pump_media(); } else if is(T::Minute) { self.heartbeat(); self.day_night(false, true); self.update_weather(false); } else if is(T::Playlist) { if !self.s.b("paused") { self.step(1, false); } } else if is(T::Phase) { self.phases(); } else if is(T::Perf) { self.pump_perf(); }
        else if is(T::Update) { self.timer(T::Update, 6 * 3600 * 1000); if self.s.b("checkUpdates") { self.check_updates(false); } } else if is(T::Display) { self.stop_timer(T::Display); self.sync(true); } else if is(T::Retire) { self.stop_timer(T::Retire); for h in std::mem::take(&mut self.retired) { Self::close(h); } for h in self.hosts.values() { if let Some(p) = &h.place { desktop::reposition(h.hwnd, p, &h.area); } } } else if is(T::Lock) { self.stop_timer(T::Lock); self.lock_screen(false); }
    }

    // ================================================================== Wallpaper-Fenster
    fn find(&self, id: &str) -> Option<Wallpaper> {
        if let Some(w) = self.lib.iter().find(|w| w.id == id) { return Some(w.clone()); }
        // native Kennungen ohne Ordner: nur was der Motor kennt
        (id == "rust/video").then(|| Wallpaper { id: id.into(), source: "builtin", folder: PathBuf::new(), manifest: json!({ "name": "video" }), url: "https://builtin.asciilive.example/video".into() })
    }
    fn slots(&self) -> Vec<Slot> {
        let all = desktop::monitors(); let one = |m: &Monitor| Slot { key: m.key.clone(), area: m.area, work: m.work, primary: m.primary, dpi: m.dpi };
        if self.s.b("span") && all.len() > 1 && !self.windowed() { let p = all.iter().find(|m| m.primary).unwrap_or(&all[0]); return vec![Slot { key: SPAN.into(), area: desktop::whole(&all), ..one(p) }]; } all.iter().map(one).collect()
    }
    fn windowed(&self) -> bool { self.s.s("embedMode").eq_ignore_ascii_case("window") }
    fn wanted(&self, key: &str) -> Option<String> { if key == SPAN { self.s.get("defaultWallpaper").as_str().filter(|s| !s.is_empty()).map(Into::into) } else { self.s.wallpaper(key) } }
    fn url(&self, w: &Wallpaper, s: &Slot) -> String {
        let v = self.s.values(&w.id); let mut q: Vec<String> = vec![]; if !v.is_empty() { q.push(format!("p={}", library::encode(&Value::Object(v.clone()).to_string()))); } q.push(format!("fpsMax={}", self.s.fps())); q.push(format!("lang={}", texts::lang()));
        let th = if self.s.s("colorTheme") == "accent" { sys::accent() } else { self.s.s("colorTheme").into() }; if !th.is_empty() { q.push(format!("theme={}", library::encode(&th))); }
        if w.source != "community" && library::wants_location(&Value::Object(v)) { if let Some(l) = self.location() { q.push(format!("loc={}", library::encode(&l))); } }
        let pet = self.s.s("pet"); if !pet.is_empty() && s.primary { q.push(format!("pet={}&petFloor={}", library::encode(pet), (s.area.y + s.area.h - s.work.y - s.work.h).max(0))); } let d = self.s.n("depth"); if d > 0.0 { q.push(format!("depth={d}")); } if self.s.b("weatherAll") { q.push("wx=1".into()); }
        format!("{}?{}", w.url, q.join("&"))
    }
    fn location(&self) -> Option<String> { let (a, b) = (self.s.get("locationLat").as_f64()?, self.s.get("locationLon").as_f64()?); Some(format!("{a:.1},{b:.1}")) }

    /// Bringt die Fenster in Einklang mit den Einstellungen. `rebuild`: alles neu einbetten.
    pub fn sync(&mut self, rebuild: bool) {
        if self.exiting { return; } let test = self.windowed(); let want: Vec<(Slot, Option<Wallpaper>)> = self.slots().into_iter().map(|s| { let w = self.wanted(&s.key).and_then(|i| self.find(&i)); (s, w) }).collect();
        let full = !test && !want.is_empty() && want.iter().all(|w| w.1.is_some()); let mut gone = false;
        // überflüssige und verwaiste Fenster; die alten laufen weiter, bis die neuen stehen
        for k in self.hosts.keys().cloned().collect::<Vec<_>>() { let h = &self.hosts[&k]; let e = want.iter().find(|w| w.0.key == k); let ok = !rebuild && e.is_some_and(|e| { let kind = if e.1.as_ref().is_some_and(|w| choose_native(&w.id, self.s.s("nativeEngine"), w.id.starts_with("rust/"))) { 2 } else if e.1.as_ref().is_some_and(|w| w.native()) { 1 } else { 0 }; let have = match &h.view { Some(View::Rust(_)) => 2, Some(View::Native(_)) => 1, _ => 0 }; kind == have && e.0.area == h.area }) && (test || h.place.as_ref().is_some_and(|p| desktop::attached(h.hwnd, p))); if !ok { let h = self.hosts.remove(&k).unwrap(); if full && desktop::alive(h.hwnd) { self.retired.push(h); } else { Self::close(h); gone = true; } } }
        let any = want.iter().any(|w| w.1.is_some()); let place = if test || !any { None } else { desktop::find_place(self.s.s("embedMode")) };
        if any && !test && place.is_none() { if !self.warned { self.warned = true; self.balloon(&t("noDesktop")); } self.status(); return; } self.warned = false; if gone && !full { desktop::refresh_wallpaper(); }
        for (slot, w) in want { let Some(w) = w else { continue }; let url = self.url(&w, &slot);
            if let Some(h) = self.hosts.get_mut(&slot.key) { h.id = w.id.clone(); h.primary = slot.primary; if h.url != url { h.url = url.clone(); h.loaded = false; match &h.view { Some(View::Native(s)) => s.send(Msg::Go(native(&url))), Some(View::Rust(_)) => {}, Some(View::Web(v)) => v.navigate(&url), None => {} } } continue; }
            self.create(slot, &w, url, place);
        }
        if !self.retired.is_empty() { self.timer(T::Retire, 4000); } self.update_pause(); self.status();
    }
    fn create(&mut self, slot: Slot, w: &Wallpaper, url: String, place: Option<Place>) { unsafe {
        let a = slot.area; let hwnd = if place.is_some() { CreateWindowExW(WS_EX_TOOLWINDOW | WS_EX_NOACTIVATE, w!("AsciiLive.View"), w!("ascii live"), WS_POPUP, -32000, -32000, a.w, a.h, None, None, None, None) } else { CreateWindowExW(WINDOW_EX_STYLE(0), w!("AsciiLive.View"), w!("ascii live"), WS_OVERLAPPEDWINDOW | WS_VISIBLE, slot.work.x + slot.work.w / 8, slot.work.y + slot.work.h / 8, slot.work.w * 3 / 4, slot.work.h * 3 / 4, None, None, None, None) };
        let Ok(hwnd) = hwnd else { return }; if let Some(p) = &place { let ok = desktop::attach(hwnd, p, &a); log(&format!("{} {:?}: {} {}", slot.key, a, p.kind, if ok { "eingebettet" } else { "nicht eingebettet" })); }
        let mut r = RECT::default(); let _ = GetClientRect(hwnd, &mut r); let key = slot.key.clone();
        let view = if choose_native(&w.id, self.s.s("nativeEngine"), w.id.starts_with("rust/")) {
            match RustHost::start(hwnd, w.id.trim_start_matches("rust/"), args("--video").as_deref().or_else(|| self.s.get("videoPath").as_str().filter(|p| std::path::Path::new(p).exists())), (r.right.max(1), r.bottom.max(1)), slot.dpi as f64) {
                Ok(v) => View::Rust(v),
                Err(e) => { error(&format!("{}: {e}", w.id)); let _ = DestroyWindow(hwnd); return; }
            }
        } else if w.native() {
            let root = if w.source == "builtin" { self.dirs.builtin.clone() } else { self.dirs.user.clone() }; let id = hwnd.0 as isize;
            View::Native(Scene::start(Options { root, url: native(&url), size: (r.right.max(1), r.bottom.max(1)), dpr: slot.dpi, window: Some(id), store: self.dirs.data.join("bestwerte.json"), direct: true, composed: place.is_some_and(|p| p.composed) }, move |e| post(move |a| a.event(id, e))))
        } else { let id = hwnd.0 as isize; View::Web(Web::open(hwnd, Kind::Wallpaper, &url, |_, _| {}, move || post(move |a| a.event(id, Event::Loaded)))) };
        self.hosts.insert(key, Host { hwnd, area: a, primary: slot.primary, dpi: slot.dpi, id: w.id.clone(), url, view: Some(view), paused: false, loaded: false, place, last_mouse: String::new(), tries: 0 });
    } }
    fn close(mut h: Host) { match h.view.take() { Some(View::Native(s)) => s.stop(), Some(View::Rust(mut r)) => r.stop(), v => drop(v) } unsafe { let _ = DestroyWindow(h.hwnd); } }
    fn event(&mut self, hwnd: isize, e: Event) {
        let Some((key, h)) = self.hosts.iter_mut().find(|h| h.1.hwnd.0 as isize == hwnd).map(|(k, h)| (k.clone(), h)) else { return };
        match e {
            Event::Log(k, t) => if k > 1 { error(&format!("{key}: {t}")) } else if k == 1 { log(&format!("{key}: {t}")) } else { debug(|| format!("{key}: {t}")) }, Event::Post(_) => {}
            Event::Loaded => { let id = h.id.clone(); log(&format!("{key}: {id} läuft")); h.loaded = true; h.tries = 0; let paused = h.paused; self.pause_view(&key, paused, true); self.greet(&key); if self.hosts.values().all(|h| h.loaded) && !self.retired.is_empty() { self.timer(T::Retire, 700); } }
            Event::Failed(t) => { h.tries += 1; error(&format!("{key}: {t} (Versuch {})", h.tries)); if h.tries >= 4 { return self.restart(); } { let old = self.hosts.remove(&key).unwrap(); let n = old.tries; Self::close(old); std::thread::spawn(move || { std::thread::sleep(std::time::Duration::from_secs(2)); post(move |a| { a.sync(false); if let Some(h) = a.hosts.get_mut(&key) { h.tries = n; } }); }); } }
        }
    }
    /// Die Grafik kommt nicht wieder (Treiber neu gestartet): einmal ganz neu anfangen, aber nicht im Kreis
    fn restart(&mut self) { if self.begun.elapsed().as_secs() < 90 { error("Grafik fällt immer wieder aus, kein weiterer Versuch"); return; } log("Neustart wegen der Grafik"); if let Ok(e) = std::env::current_exe() { let _ = std::process::Command::new(e).args(["--tray", "--neustart"]).spawn(); } self.exit(); }
    /// Was ein frisch geladenes Wallpaper wissen muss
    fn greet(&mut self, key: &str) { let f = self.s.get("focus").clone(); if !f.is_null() { self.tell(key, &json!({ "type": "focus", "focus": f }).to_string()); } if let Some(w) = self.weather.clone().filter(|_| self.wants_weather()) { self.tell(key, &w); } self.media_key.clear(); self.push_pomodoro(); }
    fn tell(&self, key: &str, m: &str) { if let Some(h) = self.hosts.get(key).filter(|h| !h.paused) { match &h.view { Some(View::Native(s)) => s.send(Msg::Host(m.into())), Some(View::Rust(_)) => {}, Some(View::Web(v)) => v.post(m), None => {} } } }
    fn send(&self, m: &str, ok: impl Fn(&App, &Host) -> bool) { for (k, h) in &self.hosts { if !h.paused && ok(self, h) { self.tell(k, m); } } }
    fn pause_view(&mut self, key: &str, p: bool, force: bool) { if let Some(h) = self.hosts.get_mut(key) { if h.paused == p && !force { return; } h.paused = p; match &h.view { Some(View::Native(s)) => s.send(Msg::Pause(p)), Some(View::Rust(r)) => r.pause(p), Some(View::Web(v)) => v.run(&format!("window.AsciiLive&&AsciiLive.setPaused&&AsciiLive.setPaused({p})")), None => {} } } }
    fn update_pause(&mut self) { let all = desktop::monitors(); for k in self.hosts.keys().cloned().collect::<Vec<_>>() { let hid = if k == SPAN { all.iter().all(|m| self.hidden.contains(&m.key)) } else { self.hidden.contains(&k) }; let p = self.s.b("paused") || hid; self.pause_view(&k, p, false); } self.feeds(); }
    fn watch(&mut self) {
        let hid = desktop::hidden(&desktop::monitors(), self.s.b("pauseOnFullscreen"), self.s.b("pauseWhenCovered"), self.s.b("pauseOnBattery")); if hid != self.hidden { debug(|| format!("verdeckt: {hid:?}")); self.hidden = hid; self.update_pause(); self.status(); }
        for h in self.hosts.values() { if let Some(p) = h.place.as_ref() { desktop::restore_parent(p); } }
        if !self.windowed() && !self.busy && (self.hosts.values().any(|h| h.place.as_ref().is_some_and(|p| !desktop::attached(h.hwnd, p))) || (self.warned && self.hosts.is_empty())) { self.busy = true; self.sync(false); self.busy = false; }
    }
    pub fn browser_gone(&mut self) { if let Some((h, _)) = self.gallery.take() { unsafe { let _ = DestroyWindow(h); } } for k in self.hosts.iter().filter(|h| matches!(h.1.view, Some(View::Web(_)))).map(|h| h.0.clone()).collect::<Vec<_>>() { if let Some(h) = self.hosts.remove(&k) { Self::close(h); } } self.timer(T::Display, 1500); }
    pub fn no_webview(&mut self) { if let Some((h, _)) = self.gallery.take() { unsafe { let _ = DestroyWindow(h); } } if message(&t("webview2Missing"), MB_YESNO | MB_ICONWARNING) == IDYES { open("https://developer.microsoft.com/microsoft-edge/webview2/"); } }

    // ================================================================== Datenquellen, nur solange sie jemand braucht
    fn tile(&self, h: &Host, k: &str) -> bool { self.find(&h.id).is_some_and(|w| w.tile(k, &self.s.values(&w.id))) }
    fn wants_audio(&self, h: &Host) -> bool { self.find(&h.id).is_some_and(|w| w.flag("audio")) || self.tile(h, "audioTile") }
    fn wants_mouse(&self, h: &Host) -> bool { let v = self.s.values(&h.id); let set = |k: &str| v.get(k).and_then(|x| x.as_str()).is_some_and(|x| !x.is_empty() && x != "none"); self.find(&h.id).is_some_and(|w| w.flag("mouse")) || (!self.s.s("pet").is_empty() && h.primary) || self.s.n("depth") > 0.0 || self.s.b("weatherAll") || set("layer") || set("mix") }
    fn feeds(&mut self) {
        let live = |a: &App, f: &dyn Fn(&App, &Host) -> bool| !a.exiting && a.hosts.values().any(|h| !h.paused && f(a, h));
        let au = live(self, &|a, h| a.wants_audio(h)); if au { self.audio.start(); } else { self.audio.stop(); } self.turn(T::Audio, au, 33);
        let sy = live(self, &|a, h| a.tile(h, "systemTile")); if self.turn(T::System, sy, 2000) && sy { self.stats.read(); let m = self.stats.read(); self.send(&m, |a, h| a.tile(h, "systemTile")); }
        let me = live(self, &|a, h| a.tile(h, "mediaTile")); if self.turn(T::Media, me, 1000) && me { self.media_key.clear(); }
        let game = live(self, &|a, h| a.find(&h.id).is_some_and(|w| w.flag("game"))); let mo = live(self, &|a, h| a.wants_mouse(h)); if mo { self.timer(T::Mouse, if game { 15 } else { 33 }); } else { self.stop_timer(T::Mouse); } self.push_pomodoro();
    }
    fn pump_mouse(&mut self) {
        let (x, y, over, down, tap) = desktop::mouse(); let win = self.windowed();
        for k in self.hosts.keys().cloned().collect::<Vec<_>>() { let h = &self.hosts[&k]; if h.paused || !self.wants_mouse(h) { continue; }
            let (a, ok) = if win { let mut p = [POINT::default()]; unsafe { MapWindowPoints(Some(h.hwnd), None, &mut p); } let mut r = RECT::default(); unsafe { let _ = GetClientRect(h.hwnd, &mut r); } (Area { x: p[0].x, y: p[0].y, w: r.right, h: r.bottom }, true) } else { (h.area, over) }; let inside = ok && a.has(x, y);
            let m = |d: bool| format!("{{\"type\":\"mouse\",\"inside\":true,\"down\":{d},\"x\":{},\"y\":{}}}", x - a.x, y - a.y); if inside && tap && !down { self.tell(&k, &m(true)); }
            let j = if inside { m(down) } else { "{\"type\":\"mouse\",\"inside\":false,\"down\":false}".into() }; if h.last_mouse == j && !(inside && tap) { continue; } self.tell(&k, &j); self.hosts.get_mut(&k).unwrap().last_mouse = j; }
    }
    fn pump_media(&mut self) { if self.media_busy { return; } self.media_busy = true; let fresh = self.media_key.is_empty(); std::thread::spawn(move || { thread_local!(static X: u8 = const { 0 }); static M: std::sync::Mutex<Option<sys::Media>> = std::sync::Mutex::new(None); let v = { let mut g = M.lock().unwrap(); if fresh || g.is_none() { *g = Some(Default::default()); } sys::media(g.as_mut().unwrap()) }; X.with(|_| ()); post(move |a| { a.media_busy = false; a.media_key = "x".into(); a.send(&v.to_string(), |a, h| a.tile(h, "mediaTile")); }); }); }
    fn pump_perf(&mut self) { if self.gallery.is_none() { self.stop_timer(T::Perf); return; } let (cpu, own, ram, own_ram, n) = self.perf.read(); let r = |v: f64| (v * 10.0).round() / 10.0; self.post_gallery(json!({ "type": "perf", "cpu": r(cpu), "appCpu": r(own), "webCpu": r(cpu - own), "ram": r(ram), "appRam": r(own_ram), "webRam": r(ram - own_ram), "procs": n, "running": self.hosts.values().filter(|h| !h.paused).count(), "total": self.hosts.len(), "fps": self.s.fps() })); }

    // ================================================================== Pomodoro, Fokus, Wetter, Tag und Nacht
    fn pomo_wall(&self) -> Option<String> { desktop::monitors().iter().filter_map(|m| self.s.wallpaper(&m.key)).find(|i| self.find(i).is_some_and(|w| w.tile("pomodoroTile", &self.s.values(i)))) }
    /// (laufende Nummer der Phase, Art: 0 Arbeit, 1 kurze, 2 lange Pause)
    fn pomo_phase(&self) -> (i64, u8) {
        let tile = self.pomo_wall().and_then(|i| serde_json::from_str::<Value>(self.s.values(&i).get("layout")?.as_str()?).ok()).and_then(|l| l["tiles"].as_array()?.iter().find(|t| t["type"] == "pomodoro").cloned()).unwrap_or(Value::Null);
        let n = |k: &str, d: i64| tile[k].as_f64().map_or(d, |v| (v.round() as i64).clamp(1, 180)); let (work, short, long, rounds) = (n("work", 25) * 60, n("short", 5) * 60, n("long", 15) * 60, n("rounds", 4)); let all = rounds * work + (rounds - 1) * short + long; let el = self.pomo.ms() / 1000; let (mut r, mut i) = (el % all, el / all * rounds * 2);
        for k in 0..rounds { if r < work { return (i, 0); } r -= work; i += 1; let last = k == rounds - 1; let b = if last { long } else { short }; if r < b { return (i, if last { 2 } else { 1 }); } r -= b; i += 1; } (i, 0)
    }
    fn pomodoro(&mut self, reset: bool) { if reset { self.pomo = Default::default(); } else { if self.pomo_wall().is_none() && self.pomo.at == 0 { self.notify(&t("pomodoroNoTile")); return; } if self.pomo.at > 0 { self.pomo.sum = self.pomo.ms(); self.pomo.at = 0; } else { self.pomo.at = now_ms(); } } self.pomo.phase = self.pomo_phase().0; self.phase_timer(); self.push_pomodoro(); }
    fn push_pomodoro(&self) { let m = json!({ "type": "pomodoro", "running": self.pomo.at > 0, "elapsed": self.pomo.ms() }).to_string(); self.send(&m, |a, h| a.tile(h, "pomodoroTile")); }
    fn phase_timer(&mut self) { let f = self.s.get("focus"); let on = self.pomo.at > 0 || (!f.is_null() && f["held"].as_f64().unwrap_or(0.0) == 0.0); self.turn(T::Phase, on, 1000); }
    fn phases(&mut self) { if self.pomo.at > 0 { let (i, k) = self.pomo_phase(); if i != self.pomo.phase { self.pomo.phase = i; self.balloon(&t(["pomodoroFocus", "pomodoroShort", "pomodoroLong"][k as usize])); } } if let Some(p) = self.focus_now() { if p != self.focus_phase { self.focus_phase = p; self.balloon(&t(if p % 2 == 0 { "pomodoroFocus" } else { "pomodoroShort" })); } } }
    fn focus_now(&self) -> Option<i64> { let f = self.s.get("focus"); let n = |k: &str| f[k].as_f64().unwrap_or(0.0) as i64; if f.is_null() { return None; } let el = if n("held") > 0 { n("held") } else { now_ms() - n("start") }.max(0); let (w, r) = (n("work").max(1) * 60000, n("rest").max(1) * 60000); Some(el / (w + r) * 2 + (el % (w + r) >= w) as i64) }
    fn set_focus(&mut self, o: Value) { let n = |k: &str, a: f64, b: f64| o[k].as_f64().unwrap_or(a).floor().clamp(a, b); let f = if n("start", 0.0, 1e15) > 0.0 { json!({ "start": n("start", 0.0, 1e15) as i64, "work": n("work", 1.0, 180.0) as i64, "rest": n("rest", 1.0, 180.0) as i64, "held": n("held", 0.0, 1e15) as i64 }) } else { Value::Null }; self.s.set("focus", f.clone()); self.focus_phase = self.focus_now().unwrap_or(0); self.phase_timer(); let m = json!({ "type": "focus", "focus": f }).to_string(); self.send(&m, |_, _| true); }
    fn wants_weather(&self) -> bool { self.s.b("weatherAll") || self.s.all_values().any(library::wants_weather) }
    fn update_weather(&mut self, force: bool) {
        if !self.wants_weather() { self.weather = None; self.weather_at = None; return; } if self.weather_busy || self.exiting || (!force && (self.weather_at.is_some_and(|t| t.elapsed().as_secs() < 900) || self.hosts.values().all(|h| h.paused))) { return; }
        let auto = self.s.b("weatherAuto"); let pos = self.s.get("locationLat").as_f64().zip(self.s.get("locationLon").as_f64()).filter(|_| auto); if auto && pos.is_none() { return; } let city = self.s.s("weatherCity").trim().to_string(); if pos.is_none() && city.is_empty() { return; } self.weather_at = Some(Instant::now()); self.weather_busy = true; let lang = texts::lang();
        std::thread::spawn(move || { let r = (|| -> Result<String, String> { let (la, lo) = match pos { Some(p) => p, None => { let j = sys::json_get(&format!("https://geocoding-api.open-meteo.com/v1/search?count=1&language={lang}&name={}", library::encode(&city)))?; let h = &j["results"][0]; (h["latitude"].as_f64().ok_or("Ort")?, h["longitude"].as_f64().ok_or("Ort")?) } }; let j = sys::json_get(&format!("https://api.open-meteo.com/v1/forecast?latitude={la:.3}&longitude={lo:.3}&current=weather_code,wind_speed_10m"))?; Ok(json!({ "type": "weather", "code": j["current"]["weather_code"].as_i64().ok_or("Wetter")?, "wind": j["current"]["wind_speed_10m"].as_f64().unwrap_or(0.0) }).to_string()) })(); post(move |a| { a.weather_busy = false; match r { Ok(w) => { a.weather = Some(w.clone()); a.send(&w, |_, _| true); } Err(e) => log(&format!("Wetter: {e}")) } }); });
    }
    fn locate(&mut self, force: bool) {
        let want = (self.s.get("dayNight")["enabled"] == true && self.s.get("dayNight")["bySun"] == true) || self.s.all_values().any(library::wants_location) || (self.s.b("weatherAuto") && self.wants_weather());
        if !want { if !self.s.get("locationLat").is_null() { self.s.set("locationLat", Value::Null); self.s.set("locationLon", Value::Null); self.s.save(); } self.located = None; return; } if self.locating || self.exiting || (!force && self.located.is_some_and(|t| t.elapsed().as_secs() < 6 * 3600)) { return; } self.locating = true;
        std::thread::spawn(|| { let r = sys::locate(); post(move |a| { a.locating = false; a.located = Some(Instant::now()); match r { Ok((la, lo)) => { if a.s.n("locationLat") == la && a.s.n("locationLon") == lo { return; } a.s.set("locationLat", la); a.s.set("locationLon", lo); a.s.save(); a.sync(false); a.day_night(false, true); a.update_weather(true); let l = a.location(); a.post_gallery(json!({ "type": "location", "loc": l })); } Err(_) => {} } }); });
    }
    fn day_night(&mut self, force: bool, sync: bool) {
        let d = self.s.get("dayNight").clone(); if d["enabled"] != true || self.exiting { return; } let n = unsafe { windows::Win32::System::SystemInformation::GetLocalTime() }; let h = n.wHour as f64 + n.wMinute as f64 / 60.0; let at = |k: &str, f: f64| d[k].as_str().and_then(|s| s.split_once(':')).and_then(|(a, b)| Some(a.parse::<f64>().ok()? + b.parse::<f64>().ok()? / 60.0)).unwrap_or(f);
        let (mut a, mut b) = (at("dayStart", 7.0), at("nightStart", 19.0)); if let (true, Some(la), Some(lo)) = (d["bySun"] == true, self.s.get("locationLat").as_f64(), self.s.get("locationLon").as_f64()) { (a, b) = sun(&n, la, lo); }
        let day = a == b || if a < b { h >= a && h < b } else { h >= a || h < b }; if !force && self.is_day == Some(day) { return; } self.is_day = Some(day); let Some(id) = d[if day { "day" } else { "night" }].as_str().filter(|i| self.find(i).is_some()) else { return };
        self.s.set("defaultWallpaper", id); self.s.set("monitorWallpapers", json!({})); self.s.save(); if sync { self.sync(false); self.schedule_lock(); }
    }
    fn set_day_night(&mut self, o: &Value) {
        let ok: Vec<(&str, Value)> = ["enabled", "bySun"].iter().filter(|k| o[**k].is_boolean()).map(|k| (*k, o[*k].clone())).chain(["day", "night"].iter().filter(|k| o[**k].as_str().is_some_and(|i| self.find(i).is_some())).map(|k| (*k, o[*k].clone()))).chain(["dayStart", "nightStart"].iter().filter(|k| o[**k].as_str().is_some_and(|s| s.contains(':'))).map(|k| (*k, o[*k].clone()))).collect();
        let d = self.s.group("dayNight"); for (k, v) in ok { d.insert(k.into(), v); } let on = d["enabled"] == true; if on && self.s.get("playlist")["enabled"] == true { self.s.group("playlist").insert("enabled".into(), false.into()); self.restart_playlist(); } self.s.save(); self.is_day = None; if on { self.day_night(true, true); } self.locate(false); self.state(None);
    }

    // ================================================================== Aktionen
    fn apply(&mut self, id: &str, values: Option<Value>, monitor: &str) {
        if self.find(id).is_none() { return; } if let Some(v) = values.filter(|v| v.is_object()) { self.s.group("values").insert(id.into(), v); } let all = matches!(monitor, "" | "all" | "span"); self.s.set("span", monitor == "span");
        if all { self.s.set("defaultWallpaper", id); self.s.set("monitorWallpapers", json!({})); } else { self.s.group("monitorWallpapers").insert(monitor.into(), id.into()); } self.s.set("paused", false); self.s.save();
        for (k, h) in &mut self.hosts { if h.id == id && (all || k == monitor) { h.url.clear(); } } // auch bei gleicher Adresse frisch anfangen
        self.sync(false); self.restart_playlist(); self.update_weather(false); self.locate(false); self.schedule_lock();
    }
    fn set_values(&mut self, id: &str, v: Value) { if !v.is_object() { return; } let beosound_queue = id == "builtin/beosound" && v["queue"] == true; self.s.group("values").insert(id.into(), v); self.s.save(); if beosound_queue { let dir = std::env::current_exe().ok().and_then(|p| p.parent().map(PathBuf::from)).unwrap_or_default(); std::thread::spawn(move || { let r = sys::spicetify_setup(&dir, true); post(move |a| a.toast(&if r == "ok" { t("bridgeReady") } else { t("bridgeInstall") })); }); } if self.hosts.values().any(|h| h.id == id) { self.sync(false); } self.update_weather(false); self.locate(false); self.feeds(); }
    fn stop_wall(&mut self, m: &str) { if matches!(m, "" | "all" | "span") { self.s.set("defaultWallpaper", Value::Null); self.s.set("monitorWallpapers", json!({})); } else { self.s.group("monitorWallpapers").insert(m.into(), "".into()); } self.s.save(); self.sync(false); }
    fn set_paused(&mut self, p: bool) { self.s.set("paused", p); self.s.save(); self.update_pause(); self.status(); }
    fn items(&self) -> Vec<String> { let mut o: Vec<String> = vec![]; for i in self.s.get("playlist")["items"].as_array().into_iter().flatten().filter_map(|i| i.as_str()) { if self.find(i).is_some() && !o.iter().any(|x| x == i) { o.push(i.into()); } } o }
    fn restart_playlist(&mut self) { self.stop_timer(T::Playlist); let p = self.s.get("playlist"); let m = p["interval"].as_i64().unwrap_or(0); if p["enabled"] == true && m > 0 && self.items().len() > 1 { self.timer(T::Playlist, (m * 60000).min(i32::MAX as i64) as u32); } }
    fn step(&mut self, dir: i64, quiet: bool) {
        let l = self.items(); let n = l.len() as i64; if n == 0 { return; } let p = self.s.get("playlist").clone(); let cur = p["position"].as_i64().unwrap_or(0).rem_euclid(n); let pos = if dir > 0 && p["shuffle"] == true && n > 1 { (cur + 1 + now_ms() / 7 % (n - 1)).rem_euclid(n) } else { (cur + dir).rem_euclid(n) };
        self.s.group("playlist").insert("position".into(), pos.into()); self.s.set("monitorWallpapers", json!({})); self.s.set("defaultWallpaper", l[pos as usize].clone()); let all = desktop::monitors(); if p["perMonitor"] == true && all.len() > 1 { for (i, m) in all.iter().enumerate() { self.s.group("monitorWallpapers").insert(m.key.clone(), l[((pos + i as i64) % n) as usize].clone().into()); } }
        self.s.save(); if quiet { return; } self.sync(false); self.restart_playlist(); self.schedule_lock();
    }
    fn set_playlist(&mut self, o: &Value) { let was = self.s.get("playlist")["enabled"] == true; let p = self.s.group("playlist"); if o["items"].is_array() { p.insert("items".into(), o["items"].clone()); } for k in ["enabled", "shuffle", "perMonitor"] { if o[k].is_boolean() { p.insert(k.into(), o[k].clone()); } } if let Some(i) = o["interval"].as_f64() { p.insert("interval".into(), (i.max(0.0) as i64).into()); } let on = p["enabled"] == true; if on && !was && self.s.get("dayNight")["enabled"] == true { self.s.group("dayNight").insert("enabled".into(), false.into()); self.state(None); } self.s.save(); if on && !was && !self.items().is_empty() { self.step(0, false); } else { self.restart_playlist(); } }
    fn next(&mut self, dir: i64) {
        if self.items().len() > 1 { self.step(dir, false); return; } let lang = texts::lang(); let mut l: Vec<(usize, String, String, String)> = self.lib.iter().map(|w| { let c = w.manifest["category"].as_str().unwrap_or("Eigene"); (ORDER.iter().position(|o| *o == c).unwrap_or(100), c.into(), w.name(&lang).to_lowercase(), w.id.clone()) }).collect(); l.sort(); if l.is_empty() { return; }
        let cur = self.s.get("defaultWallpaper").as_str().map(String::from).or_else(|| self.hosts.values().next().map(|h| h.id.clone())); let n = l.len() as i64; let i = l.iter().position(|w| Some(&w.3) == cur.as_ref()).map_or(if dir > 0 { 0 } else { n - 1 }, |i| (i as i64 + dir).rem_euclid(n)); let id = l[i as usize].3.clone(); self.apply(&id, None, "all");
    }
    fn action(&mut self, a: &str) { match a { "next" => self.next(1), "prev" => self.next(-1), "pause" => { let p = !self.s.b("paused"); self.set_paused(p) } "gallery" => self.show_gallery(), "pomodoro" => self.pomodoro(false), "lockscreen" => self.lock_screen(true), _ => {} } }
    fn apply_hotkeys(&mut self, off: bool) { unsafe {
        for i in self.hotkeys.drain() { let _ = UnregisterHotKey(Some(self.main), i.0); } self.hotkey_ok.clear(); if off || !self.s.b("hotkeysEnabled") { return; } let map = self.s.get("hotkeys").as_object().cloned().unwrap_or_default();
        for (i, (a, c)) in map.into_iter().enumerate() { let c = c.as_str().unwrap_or(""); if c.trim().is_empty() { continue; } let ok = combo(c).is_some_and(|(m, k)| RegisterHotKey(Some(self.main), i as i32 + 1, m | MOD_NOREPEAT, k).is_ok()); if ok { self.hotkeys.insert(i as i32 + 1, a.clone()); } self.hotkey_ok.insert(a, ok.into()); }
    } }
    fn post_hotkeys(&self) { self.post_gallery(json!({ "type": "hotkeys", "hotkeys": self.s.get("hotkeys"), "hotkeyStatus": self.hotkey_ok, "hotkeysEnabled": self.s.b("hotkeysEnabled") })); }
    fn setting(&mut self, k: &str, v: &Value) {
        let b = |d: bool| v.as_bool().unwrap_or(d); let s = |d: &str| v.as_str().unwrap_or(d).to_string();
        match k {
            "autostart" => { if let Err(e) = sys::set_autostart(b(false)) { self.toast(&(t("autostartFailed") + &e)); } return; } "pauseOnFullscreen" | "pauseWhenCovered" | "pauseOnBattery" | "checkUpdates" => self.s.set(k, b(true)),
            "performance" | "colorTheme" | "pet" => { self.s.set(k, s("")); self.s.save(); self.sync(false); return; } "theme" => self.s.set(k, s("system")), "language" => { self.s.set(k, s("auto")); texts::set(self.s.s("language"), &sys::language()); self.s.save(); self.state(None); self.sync(false); return; }
            "debugLog" => { self.s.set(k, b(false)); support::set_detail(self.s.b(k)); } "embedMode" => { self.s.set(k, match s("auto").as_str() { "classic" => "Classic", "raised" => "Raised", "raisedLayered" => "RaisedLayered", "window" => "Window", _ => "Auto" }); self.s.save(); self.sync(true); return; }
            "hotkeysEnabled" => { self.s.set(k, b(true)); self.s.save(); self.apply_hotkeys(false); self.post_hotkeys(); return; } "lockScreenAuto" => { self.s.set(k, b(false)); self.s.save(); self.schedule_lock(); return; }
            "depth" => { let d = v.as_f64().or(v.as_str().and_then(|x| x.parse().ok())).unwrap_or(0.0).clamp(0.0, 1.5); self.s.set(k, d); self.s.save(); self.sync(false); return; } "weatherAll" => { self.s.set(k, b(false)); self.s.save(); self.sync(false); self.locate(false); self.update_weather(true); return; } "weatherAuto" => { self.s.set(k, b(false)); self.s.save(); self.locate(true); self.update_weather(true); return; }
            "weatherCity" => { self.s.set(k, s("").trim().chars().take(80).collect::<String>()); self.s.save(); self.update_weather(true); return; } "focus" => self.set_focus(v.clone()), "focusWork" | "focusRest" => self.s.set(k, (v.as_f64().or(v.as_str().and_then(|x| x.parse().ok())).unwrap_or(25.0) as i64).clamp(1, 180)),
            "userNetwork" => { self.s.set(k, b(false)); self.s.save(); self.browser_gone(); return; } "saverOn" => { saver::set(b(false), saver::minutes()); return; } "saverMinutes" => { saver::set(true, v.as_f64().or(v.as_str().and_then(|x| x.parse().ok())).unwrap_or(10.0) as u32); return; } "saverWallpaper" => self.s.set(k, s("")), _ => return,
        }
        self.s.save();
    }
    fn schedule_lock(&mut self) { if self.s.b("lockScreenAuto") && !self.exiting { self.timer(T::Lock, 6000); } }
    fn lock_screen(&mut self, manual: bool) {
        let Some(s) = self.hosts.values().filter(|h| h.loaded).max_by_key(|h| h.primary).and_then(|h| match &h.view { Some(View::Native(s)) => Some(s), _ => None }) else { if manual { self.notify(&t("lockNoWallpaper")); } return }; let (tx, rx) = std::sync::mpsc::channel(); if self.hosts.values().any(|h| h.paused) { if manual { self.notify(&t("lockNoWallpaper")); } return; } s.send(Msg::Shot(tx)); let dir = self.dirs.cache.join("lockscreen");
        std::thread::spawn(move || { let r = (|| { let (w, h, d) = rx.recv_timeout(std::time::Duration::from_secs(8)).map_err(|e| e.to_string())?; let _ = std::fs::create_dir_all(&dir); for f in std::fs::read_dir(&dir).into_iter().flatten().flatten() { let _ = std::fs::remove_file(f.path()); } let f = dir.join(format!("{}.png", now_ms())); image::save_buffer(&f, &d, w as u32, h as u32, image::ColorType::Rgba8).map_err(|e| e.to_string())?; sys::lock_screen(&f) })(); post(move |a| match r { Ok(()) => if manual { a.notify(&t("lockDone")) }, Err(e) => { log(&format!("Sperrbildschirm: {e}")); if manual { a.notify(&(t("lockFailed") + &e)); } } }); });
    }

    // ================================================================== Galerie
    fn post_gallery(&self, v: Value) { if let Some((_, g)) = &self.gallery { g.post(&v.to_string()); } }
    fn toast(&self, s: &str) { self.post_gallery(json!({ "type": "toast", "text": s })); }
    fn notify(&mut self, s: &str) { if self.gallery.is_some() { self.toast(s); } else { self.balloon(s); } }
    fn monitor_list(&self) -> Value { desktop::monitors().iter().enumerate().map(|(i, m)| json!({ "id": m.key, "label": t1("monitor", &(i + 1).to_string()), "primary": m.primary, "x": m.area.x, "y": m.area.y, "w": m.area.w, "h": m.area.h, "wallpaper": self.s.wallpaper(&m.key).filter(|w| self.find(w).is_some()), "paused": self.s.b("paused") || self.hidden.contains(&m.key) })).collect() }
    fn status(&self) { self.post_gallery(json!({ "type": "status", "monitors": self.monitor_list(), "paused": self.s.b("paused"), "span": self.s.b("span") })); }
    fn state(&self, select: Option<&str>) {
        if self.gallery.is_none() { return; } let mut list: Vec<Value> = vec![json!({ "id": "rust/video", "source": "builtin", "url": "https://builtin.asciilive.example/video", "manifest": { "name": t("videoRust"), "description": t("videoDesc"), "category": "Eigene Videos" }, "values": self.s.values("rust/video") })];
        list.extend(self.lib.iter().map(|w| json!({ "id": w.id, "source": w.source, "url": w.url, "manifest": w.manifest, "values": self.s.values(&w.id) }))); let mut st = Map::new();
        for k in ["pauseOnFullscreen", "pauseWhenCovered", "pauseOnBattery", "performance", "language", "theme", "checkUpdates", "hotkeysEnabled", "lockScreenAuto", "colorTheme", "pet", "weatherAll", "weatherAuto", "weatherCity", "focus", "focusWork", "focusRest", "userNetwork", "saverWallpaper"] { st.insert(k.into(), self.s.get(k).clone()); }
        let e = self.s.s("embedMode"); st.insert("embedMode".into(), (e[..e.len().min(1)].to_lowercase() + e.get(1..).unwrap_or("")).into()); st.insert("depth".into(), format!("{}", self.s.n("depth")).into()); st.insert("autostart".into(), sys::autostart().into()); st.insert("saverOn".into(), saver::enabled().into()); st.insert("saverMinutes".into(), saver::minutes().to_string().into());
        let mut pl = self.s.get("playlist").clone(); pl["items"] = self.items().into(); self.post_gallery(json!({ "type": "state", "wallpapers": list, "monitors": self.monitor_list(), "paused": self.s.b("paused"), "span": self.s.b("span"), "select": select, "version": env!("CARGO_PKG_VERSION"), "lang": texts::lang(), "settings": st, "store": false, "accent": sys::accent(), "loc": self.location(), "dayNight": self.s.get("dayNight"), "hotkeys": self.s.get("hotkeys"), "hotkeyStatus": self.hotkey_ok, "playlist": pl, "support": { "on": support::detail(), "title": t("support"), "log": t("debugLog"), "logSub": t("debugLogSub"), "file": t("supportFile"), "fileSub": t("supportFileSub"), "open": t("show"), "make": t("make") } }));
    }
    pub fn show_gallery(&mut self) { unsafe {
        if self.exiting { return; } if let Some((h, _)) = &self.gallery { if IsIconic(*h).as_bool() { let _ = ShowWindow(*h, SW_RESTORE); } let _ = SetForegroundWindow(*h); return; }
        let ms = desktop::monitors(); let Some(m) = ms.iter().find(|m| m.primary).or(ms.first()) else { return }; let (w, h) = (((1320.0 * m.dpi) as i32).min(m.work.w), ((840.0 * m.dpi) as i32).min(m.work.h));
        let Ok(win) = CreateWindowExW(WINDOW_EX_STYLE(0), w!("AsciiLive.Gallery"), w!("ascii live"), WS_OVERLAPPEDWINDOW, m.work.x + (m.work.w - w) / 2, m.work.y + (m.work.h - h) / 2, w, h, None, None, None, None) else { return }; titlebar(win, true); let _ = ShowWindow(win, SW_SHOW); let _ = SetForegroundWindow(win);
        let g = Web::open(win, Kind::Gallery, &format!("https://{}/gallery.html", web::UI), |m, f| post(move |a| a.command(&m, f)), || {}); self.gallery = Some((win, g));
    } }
    fn command(&mut self, m: &str, files: Vec<String>) {
        let Ok(m) = serde_json::from_str::<Value>(m) else { return }; debug(|| format!("Galerie: {} {} {} {}", m["cmd"], m["id"].as_str().unwrap_or(""), m["monitor"].as_str().unwrap_or(""), if m["cmd"] == "setting" { let k = m["key"].as_str().unwrap_or(""); if k == "weatherCity" { k.into() } else { format!("{k}={}", m["value"]) } } else { String::new() })); let s = |k: &str| m[k].as_str().unwrap_or("").to_string(); let (id, mon) = (s("id"), s("monitor"));
        match m["cmd"].as_str().unwrap_or("") {
            "init" => self.state(None), "apply" => self.apply(&id, Some(m["values"].clone()), &mon), "values" => self.set_values(&id, m["values"].clone()), "stop" => self.stop_wall(&mon), "titlebar" => { if let Some((h, _)) = &self.gallery { titlebar(*h, m["dark"].as_bool().unwrap_or(true)); } }
            "pause" => self.set_paused(m["value"] == true), "setting" => self.setting(&s("key"), &m["value"]), "rescan" => self.rescan(None), "checkUpdates" => self.check_updates(true), "playlist" => self.set_playlist(&m["playlist"]), "playlistStep" => self.step(m["dir"].as_i64().unwrap_or(1), false), "dayNight" => self.set_day_night(&m["dayNight"]), "pomodoro" => self.pomodoro(m["action"] == "reset"),
            "openFolder" => { let p = match s("target").as_str() { "user" => Some(self.dirs.user.clone()), "clips" => Some(folder(&FOLDERID_Videos).join("AsciiLive")), t => self.find(t).map(|w| w.folder.clone()) }; if let Some(p) = p.filter(|p| p.exists()) { open(&p.to_string_lossy()); } }
            "importVideo" => { let f = pick(&t("videos"), &format!("{}\0*.mp4;*.webm;*.mov;*.m4v;*.gif\0{}\0*.*\0\0", t("videos"), t("allFiles"))); if let Some(p) = f.first() { let dir = folder(&FOLDERID_Videos).join("AsciiLive"); let _ = std::fs::create_dir_all(&dir); let to = dir.join(p.rsplit(['\\', '/']).next().unwrap_or("clip.mp4")); let _ = std::fs::copy(p, &to); self.s.set("videoPath", to.to_string_lossy().to_string()); self.s.save(); self.toast(&t("videoSaved")); } } "importCancel" => {}
            "hotkey" => { self.s.group("hotkeys").insert(s("action"), s("combo").into()); self.s.save(); self.apply_hotkeys(false); self.post_hotkeys(); } "hotkeyRecord" => { let on = m["on"] == true; self.apply_hotkeys(on); if !on { self.post_hotkeys(); } } "hotkeysReset" => { self.s.set("hotkeys", settings::default_hotkeys()); self.s.save(); self.apply_hotkeys(false); self.post_hotkeys(); }
            "perf" => { if m["on"] == true { self.perf.read(); self.timer(T::Perf, 1000); } else { self.stop_timer(T::Perf); } } "community" => open(&format!("https://samet04.github.io/AsciiLive/{}community/", if texts::lang() == "de" { "de/" } else { "" })), "communityInstall" => self.install(id, s("name")), "lockscreen" => self.lock_screen(true), "saverTest" => saver::test(),
            "importPhoto" => { let f = pick(&t("pickPhotos"), &format!("{}\0*.jpg;*.jpeg;*.png;*.bmp;*.gif;*.webp\0{}\0*.*\0\0", t("images"), t("allFiles"))); self.import(f); } "importFiles" => self.import(files), "delete" => self.delete(&id),
            "supportFile" => self.support_file(), "openLogs" => open(&self.dirs.data.join("logs").to_string_lossy()), "exportLayout" => { if let Some(p) = save_as(&t("exportTitle"), &s("name"), "asciilive", &t("layoutFiles")) { match std::fs::write(p, s("json")) { Ok(()) => self.toast(&t("exported")), Err(e) => self.toast(&(t("exportFailed") + &e.to_string())) } } } "clip" => self.clip(&m), _ => {}
        }
    }
    fn rescan(&mut self, select: Option<&str>) { self.lib = library::scan(&self.dirs); self.state(select); self.sync(false); }
    fn import(&mut self, files: Vec<String>) {
        if files.is_empty() { return; } let user = self.dirs.user.clone(); let builtin = self.dirs.builtin.clone(); std::thread::spawn(move || { let (mut ok, mut bad, mut video, mut vpath) = (vec![], vec![], false, None); for f in files { let n = f.rsplit(['\\', '/']).next().unwrap_or("").to_string(); if importer::is_video(&n) { video = true; if vpath.is_none() { vpath = Some(f.clone()); } continue; } match importer::photo(&f, &user, &builtin) { Ok(i) => ok.push(i), Err(e) => bad.push(format!("{n}: {e}")) } }
            post(move |a| { if let Some(i) = ok.first() { a.rescan(Some(i)); a.toast(&if ok.len() == 1 { t("imported1") } else { t1("importedN", &ok.len().to_string()) }); } if video { if let Some(p) = vpath { let dir = folder(&FOLDERID_Videos).join("AsciiLive"); let _ = std::fs::create_dir_all(&dir); let to = dir.join(p.rsplit(['\\', '/']).next().unwrap_or("clip.mp4")); let _ = std::fs::copy(&p, &to); a.s.set("videoPath", to.to_string_lossy().to_string()); a.s.save(); a.toast(&t("videoSaved")); } } if !bad.is_empty() { message(&format!("{}\n\n{}", t("importErrors"), bad.join("\n")), MB_ICONWARNING); } }); });
    }
    fn delete(&mut self, id: &str) {
        let Some(w) = self.find(id) else { return }; if w.source == "builtin" { return; } if message(&t1("confirmTrash", &w.name(&texts::lang())), MB_YESNO | MB_ICONQUESTION | MB_DEFBUTTON2) != IDYES { return; } if self.s.get("defaultWallpaper") == id { self.s.set("defaultWallpaper", Value::Null); } for (_, v) in self.s.group("monitorWallpapers").iter_mut() { if v == id { *v = "".into(); } } self.s.group("values").remove(id); self.s.save(); self.post_gallery(json!({ "type": "release", "id": id })); self.sync(false);
        let mut p = wide(&w.folder.to_string_lossy()); p.push(0); let mut o = SHFILEOPSTRUCTW { wFunc: FO_DELETE, pFrom: PCWSTR(p.as_ptr()), fFlags: (FOF_ALLOWUNDO | FOF_NOCONFIRMATION | FOF_SILENT).0 as u16, ..Default::default() }; if unsafe { SHFileOperationW(&mut o) } != 0 { self.toast(&t("deleteFailed")); } self.rescan(None);
    }
    fn clip(&mut self, m: &Value) {
        use std::io::Write; match m["op"].as_str() { Some("begin") => { let p = std::env::temp_dir().join(format!("asciilive-{}.tmp", now_ms())); self.clip = std::fs::File::create(&p).ok().map(|f| (p, f)); } Some("data") => { if let (Some((_, f)), Some(d)) = (&mut self.clip, m["data"].as_str()) { let _ = f.write_all(&sys::unbase64(d)); } }
            Some("end") => { let Some((p, f)) = self.clip.take() else { return }; drop(f); let ext = if m["ext"] == "gif" { "gif" } else { "mp4" }; let _ = std::fs::create_dir_all(folder(&FOLDERID_Videos).join("AsciiLive")); if let Some(to) = save_as(&t("clipTitle"), &format!("AsciiLive {}", m["name"].as_str().unwrap_or("clip")), ext, &ext.to_uppercase()) { match std::fs::copy(&p, &to) { Ok(_) => open(&to.parent().unwrap_or(&to).to_string_lossy()), Err(e) => self.toast(&(t("exportFailed") + &e.to_string())) } } let _ = std::fs::remove_file(p); } _ => {} }
    }
    fn install(&mut self, slug: String, name: String) { if self.busy { return; } self.busy = true; let dir = self.dirs.community.clone(); self.post_gallery(json!({ "type": "import", "name": name, "percent": 0, "done": false })); std::thread::spawn(move || { let n = name.clone(); let r = importer::community(&slug, &dir, move |p| { let n = n.clone(); post(move |a| a.post_gallery(json!({ "type": "import", "name": n, "percent": p, "done": false }))); }); post(move |a| { a.busy = false; a.post_gallery(json!({ "type": "import", "name": "", "percent": 100, "done": true })); match r { Ok(id) => { for h in a.hosts.values() { if let (true, Some(View::Web(v))) = (h.id == id, &h.view) { v.reload(); } } a.rescan(Some(&id)); a.toast(&t("communityDone")); } Err(e) => { log(&format!("Community: {e}")); a.toast(&t("communityFailed")); } } }); }); }
    fn check_updates(&mut self, manual: bool) {
        if self.checking { return; } self.checking = true; std::thread::spawn(move || { let r = sys::json_get("https://api.github.com/repos/Tonttis/AsciiLive/releases/latest"); post(move |a| { a.checking = false; let own = env!("CARGO_PKG_VERSION"); let num = |v: &str| v.trim_start_matches('v').split(['-', '+']).next().unwrap_or("").split('.').map(|n| n.parse::<u32>().unwrap_or(0)).collect::<Vec<_>>(); match r { Err(e) => { log(&format!("Update: {e}")); if manual { a.notify(&t("updateFailed")); } } Ok(j) => { let tag = j["tag_name"].as_str().unwrap_or(""); if num(tag) <= num(own) { if manual { a.notify(&t1("upToDate", own)); } return; } if !manual && a.s.get("skippedVersion") == tag { return; } if message(&t("updateText").replace("{0}", tag.trim_start_matches('v')).replace("{1}", own), MB_YESNO | MB_ICONINFORMATION) == IDYES { open(&format!("{REPO}/releases/latest")); } else { a.s.set("skippedVersion", tag); a.s.save(); } } } }); });
    }

    // ================================================================== Hilfe bei Problemen
    /// Was man über den Rechner wissen muss, um einen Fehler zu verstehen
    fn facts(&self) -> String {
        let mut o = vec![format!("ascii live {} (Rust)", env!("CARGO_PKG_VERSION")), sys::describe(), format!("Grafik: {}", engine::egl().map_or_else(|e| format!("FEHLER {e}"), |e| e.info.clone())), format!("WebView2: {}", web::version())];
        for m in desktop::monitors() { o.push(format!("Monitor {}: {}x{} bei {},{} | Arbeitsfläche {}x{} | {} % {}", m.key, m.area.w, m.area.h, m.area.x, m.area.y, m.work.w, m.work.h, (m.dpi * 100.0).round(), if m.primary { "| Haupt" } else { "" })); } o.push(format!("Platz hinter den Symbolen: {}", desktop::describe())); o.join("\n")
    }
    pub fn support_text(&mut self) -> String { let p = self.perf.read(); let own = self.lib.iter().filter(|w| w.source != "builtin").count(); format!("{}\nZeit: {} UTC\nVerbrauch: {:.0} MB privat (davon wir {:.0}), {} Prozesse\n{}\nPausiert: {} | verdeckt: {:?}\nBibliothek: {} Wallpaper, davon {own} eigene oder geladene\nTastenkürzel: {}\n\nEinstellungen:\n{}", self.facts(), support::stamp(now_ms() as u128), p.2, p.3, p.4, self.report(), self.s.b("paused"), self.hidden, self.lib.len(), Value::Object(self.hotkey_ok.clone()), serde_json::to_string_pretty(&support::settings(self.s.all())).unwrap_or_default()) }
    fn support_file(&mut self) { let f = folder(&FOLDERID_Desktop).join(format!("AsciiLive-Support-{}.txt", support::stamp(now_ms() as u128)[..16].replace([' ', ':'], "-"))); let text = self.support_text(); match support::write_file(&f, &text) { Ok(()) => { let a = wide(&format!("/select,\"{}\"", f.display())); unsafe { ShellExecuteW(None, w!("open"), w!("explorer.exe"), PCWSTR(a.as_ptr()), None, SW_SHOWNORMAL); } self.notify(&t("supportDone")); } Err(e) => { error(&format!("Support-Datei: {e}")); self.notify(&(t("exportFailed") + &e.to_string())); } } }
    /// Alle 20 Sekunden ein Lebenszeichen mit Messwerten, nur im Debug-Protokoll
    fn heartbeat(&mut self) { if !support::detail() { return; } let p = self.perf.read(); let r = self.report(); debug(|| format!("Verbrauch: {:.1} % Prozessor gesamt (wir {:.1}), {:.0} MB (wir {:.0}), {} Prozesse | {r}", p.0, p.1, p.2, p.3, p.4)); for (k, s) in self.scenes() { let (tx, rx) = std::sync::mpsc::channel(); s.send(Msg::Stats(tx)); let k = k.clone(); std::thread::spawn(move || if let Ok(s) = rx.recv_timeout(std::time::Duration::from_secs(5)) { debug(|| format!("{k}: {} Bilder, im Schnitt {:.1} ms (Skript {:.1}), JS {:.0} MB, erstes Bild nach {:.0} ms", s.frames, s.busy_ms / s.frames.max(1) as f64, s.js_ms / s.frames.max(1) as f64, s.heap_mb, s.first_ms)); }); } }

    // ================================================================== Symbol und Menü
    fn tray(&self, what: NOTIFY_ICON_MESSAGE) { unsafe { let mut n = self.icon(); n.uFlags = NIF_ICON | NIF_MESSAGE | NIF_TIP; n.uCallbackMessage = WM_TRAY; let i = GetModuleHandleW(None).unwrap_or_default(); n.hIcon = LoadIconW(Some(i.into()), PCWSTR(1 as *const u16)).unwrap_or_default(); for (a, b) in n.szTip.iter_mut().zip(wide("ascii live")) { *a = b; } let _ = Shell_NotifyIconW(what, &n); } }
    fn icon(&self) -> NOTIFYICONDATAW { NOTIFYICONDATAW { cbSize: size_of::<NOTIFYICONDATAW>() as u32, hWnd: self.main, uID: 1, ..Default::default() } }
    fn balloon(&self, s: &str) { unsafe { let mut n = self.icon(); n.uFlags = NIF_INFO; n.dwInfoFlags = NIIF_INFO; for (a, b) in n.szInfo.iter_mut().take(255).zip(wide(s)) { *a = b; } for (a, b) in n.szInfoTitle.iter_mut().zip(wide("ascii live")) { *a = b; } let _ = Shell_NotifyIconW(NIM_MODIFY, &n); } }
    fn menu(&mut self) { unsafe {
        let Ok(menu) = CreatePopupMenu() else { return }; let mut acts: Vec<Box<dyn FnOnce(&mut App)>> = vec![]; let ms = desktop::monitors(); let any = ms.iter().any(|m| self.s.wallpaper(&m.key).is_some());
        fn add(menu: HMENU, acts: &mut Vec<Box<dyn FnOnce(&mut App)>>, text: &str, on: bool, check: bool, f: impl FnOnce(&mut App) + 'static) { acts.push(Box::new(f)); let mut fl = MF_STRING; if !on { fl |= MF_GRAYED; } if check { fl |= MF_CHECKED; } unsafe { let _ = AppendMenuW(menu, fl, acts.len(), PCWSTR(wide(&text.replace('&', "&&")).as_ptr())); } }
        let hk = |a: &App, k: &str| { let c = a.s.get("hotkeys")[k].as_str().unwrap_or("").to_string(); if a.s.b("hotkeysEnabled") && !c.is_empty() { format!("\t{c}") } else { String::new() } };
        add(menu, &mut acts, &t("openGallery"), true, false, |a| a.show_gallery()); let _ = SetMenuDefaultItem(menu, 1, 0); let p = self.s.b("paused"); add(menu, &mut acts, &(t(if p { "resume" } else { "pause" }) + &hk(self, "pause")), any, false, move |a| a.set_paused(!p)); add(menu, &mut acts, &(t("nextWallpaper") + &hk(self, "next")), true, false, |a| a.next(1));
        let pl = self.s.get("playlist")["enabled"] == true; if !self.items().is_empty() { add(menu, &mut acts, &t("playlist"), true, pl, move |a| { a.set_playlist(&json!({ "enabled": !pl })); a.state(None); }); } if self.pomo_wall().is_some() || self.pomo.ms() > 0 { add(menu, &mut acts, &t(if self.pomo.at > 0 { "pomodoroPause" } else { "pomodoroStart" }), true, false, |a| a.pomodoro(false)); if self.pomo.ms() > 0 { add(menu, &mut acts, &t("pomodoroReset"), true, false, |a| a.pomodoro(true)); } }
        let f = !self.s.get("focus").is_null(); add(menu, &mut acts, &t(if f { "focusStop" } else { "focusStart" }), any || f, false, move |a| { let v = if f { Value::Null } else { json!({ "start": now_ms(), "work": a.s.n("focusWork"), "rest": a.s.n("focusRest") }) }; a.set_focus(v); a.s.save(); a.state(None); });
        let lang = texts::lang(); let mut names: Vec<(String, String)> = self.lib.iter().map(|w| (w.name(&lang), w.id.clone())).collect(); names.sort_by_key(|n| n.0.to_lowercase()); let mut groups = if ms.len() <= 1 { vec![(t("wallpaper"), "all".to_string())] } else { vec![(t("allMonitors"), "all".into()), (t("spanMonitors"), "span".into())] }; if ms.len() > 1 { for (i, m) in ms.iter().enumerate() { groups.push((t1("monitor", &(i + 1).to_string()) + &if m.primary { format!(" ({})", t("primary")) } else { String::new() }, m.key.clone())); } }
        for (label, key) in groups { let Ok(sub) = CreatePopupMenu() else { continue }; let span = self.s.b("span"); let cur = match key.as_str() { "span" => span.then(|| self.wanted(SPAN)).flatten(), "all" => (!span).then(|| self.wanted(SPAN)).flatten(), k => (!span).then(|| self.s.wallpaper(k)).flatten() }; for (n, id) in &names { let (i, k) = (id.clone(), key.clone()); add(sub, &mut acts, n, true, cur.as_ref() == Some(id), move |a| a.apply(&i, None, &k)); } let _ = AppendMenuW(sub, MF_SEPARATOR, 0, None); let k = key.clone(); add(sub, &mut acts, &t("off"), true, cur.is_none(), move |a| a.stop_wall(&k)); let _ = AppendMenuW(menu, MF_POPUP, sub.0 as usize, PCWSTR(wide(&label).as_ptr())); }
        add(menu, &mut acts, &(t("setLockScreen") + &hk(self, "lockscreen")), !self.hosts.is_empty(), false, |a| a.lock_screen(true)); add(menu, &mut acts, &t("reembed"), true, false, |a| a.sync(true)); add(menu, &mut acts, &t("checkUpdates"), true, false, |a| a.check_updates(true)); if let Ok(sub) = CreatePopupMenu() { let d = support::detail(); add(sub, &mut acts, &t("debugLog"), true, d, move |a| { a.setting("debugLog", &(!d).into()); a.state(None); }); add(sub, &mut acts, &t("supportFile"), true, false, |a| a.support_file()); add(sub, &mut acts, &t("openLogs"), true, false, |a| open(&a.dirs.data.join("logs").to_string_lossy())); let _ = AppendMenuW(menu, MF_POPUP, sub.0 as usize, PCWSTR(wide(&t("support")).as_ptr())); }
        let _ = AppendMenuW(menu, MF_SEPARATOR, 0, None); add(menu, &mut acts, &t("exit"), true, false, |a| a.exit());
        let mut p = POINT::default(); let _ = GetCursorPos(&mut p); let _ = SetForegroundWindow(self.main); let n = TrackPopupMenu(menu, TPM_RETURNCMD | TPM_RIGHTBUTTON, p.x, p.y, None, self.main, None); let _ = DestroyMenu(menu); if n.0 > 0 { acts.swap_remove(n.0 as usize - 1)(self); }
    } }
    /// Für die Tests: Was läuft gerade?
    pub fn report(&self) -> String { format!("Fenster {} | {}", self.hosts.len(), self.hosts.iter().map(|(k, h)| format!("{k} {} geladen={} angehalten={} {:?}", h.id, h.loaded, h.paused, h.place.map(|p| p.kind))).collect::<Vec<_>>().join("; ")) }
    pub fn test_eval(&self, js: &str, f: impl FnOnce(String) + 'static) { match &self.gallery { Some((_, g)) => g.eval(js, f), None => f("keine Galerie".into()) } }
    pub fn scenes(&self) -> impl Iterator<Item = (&String, &Scene)> { self.hosts.iter().filter_map(|(k, h)| match &h.view { Some(View::Native(s)) => Some((k, s)), _ => None }) }
    pub fn test_command(&mut self, m: &str) { self.command(m, vec![]) }
    pub fn test_perf(&mut self) -> (f64, f64, f64, f64, usize) { self.perf.read() }
}

/// Die Szene kennt nur eine Adresse, egal aus welchem Ordner sie kommt.
fn native(u: &str) -> String { u.replacen("https://builtin.asciilive.example/", "https://app.asciilive.example/", 1).replacen("https://user.asciilive.example/", "https://app.asciilive.example/", 1) }
fn titlebar(h: HWND, dark: bool) { unsafe { let on = dark as i32; let _ = DwmSetWindowAttribute(h, DWMWINDOWATTRIBUTE(20), &on as *const _ as *const _, 4); let c: u32 = if dark { 0x100f0f } else { 0xf1efef }; let _ = DwmSetWindowAttribute(h, DWMWINDOWATTRIBUTE(35), &c as *const _ as *const _, 4); } }
/// Sonnenauf- und -untergang in Ortszeit
fn sun(n: &SYSTEMTIME, la: f64, lo: f64) -> (f64, f64) {
    use std::f64::consts::PI; let days = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334]; let leap = n.wYear % 4 == 0 && (n.wYear % 100 != 0 || n.wYear % 400 == 0); let d = (days[n.wMonth.clamp(1, 12) as usize - 1] + n.wDay as i32 + (leap && n.wMonth > 2) as i32) as f64;
    let mut z = windows::Win32::System::Time::TIME_ZONE_INFORMATION::default(); let k = unsafe { windows::Win32::System::Time::GetTimeZoneInformation(&mut z) }; let off = -(z.Bias + if k == 2 { z.DaylightBias } else { z.StandardBias }) as f64 / 60.0;
    let de = 23.44 * (2.0 * PI * (284.0 + d) / 365.0).sin() * PI / 180.0; let ph = la * PI / 180.0; let c = ((-0.833 * PI / 180.0).sin() - ph.sin() * de.sin()) / (ph.cos() * de.cos()); let half = c.clamp(-1.0, 1.0).acos() * 12.0 / PI; let b = 2.0 * PI * (d - 81.0) / 364.0; let eq = (9.87 * (2.0 * b).sin() - 7.53 * b.cos() - 1.5 * b.sin()) / 60.0; let noon = 12.0 + off - lo / 15.0 - eq; (noon - half, noon + half)
}
fn combo(c: &str) -> Option<(HOT_KEY_MODIFIERS, u32)> {
    let (mut m, mut k) = (HOT_KEY_MODIFIERS(0), 0u32); for p in c.split('+').map(|p| p.trim().to_lowercase()).filter(|p| !p.is_empty()) { match p.as_str() { "ctrl" | "control" | "strg" => m |= MOD_CONTROL, "alt" => m |= MOD_ALT, "shift" => m |= MOD_SHIFT, "win" | "meta" => m |= MOD_WIN, p => { if k != 0 { return None; }
        k = match p { "left" => 0x25, "up" => 0x26, "right" => 0x27, "down" => 0x28, "pageup" | "prior" => 0x21, "pagedown" | "next" => 0x22, "end" => 0x23, "home" => 0x24, "insert" => 0x2D, "delete" => 0x2E, "space" => 0x20, "tab" => 9, "return" | "enter" => 13, "escape" => 27, "back" => 8, "pause" => 0x13, "oemplus" => 0xBB, "oemcomma" => 0xBC, "oemminus" => 0xBD, "oemperiod" => 0xBE,
            p if p.len() == 1 && p.as_bytes()[0].is_ascii_alphanumeric() => p.to_uppercase().as_bytes()[0] as u32, p if p.starts_with('d') && p.len() == 2 && p.as_bytes()[1].is_ascii_digit() => p.as_bytes()[1] as u32, p if p.starts_with("numpad") => 0x60 + p[6..].parse::<u32>().ok().filter(|n| *n < 10)?, p if p.starts_with('f') => 0x6F + p[1..].parse::<u32>().ok().filter(|n| (1..=24).contains(n))?, _ => return None }; } } }
    (k != 0 && m.0 != 0).then_some((m, k))
}
fn owner() -> HWND { app().gallery.as_ref().map(|g| g.0).unwrap_or_default() }
fn pick(title: &str, filter: &str) -> Vec<String> { unsafe {
    let mut b = vec![0u16; 65536]; let (ti, fi) = (wide(title), filter.encode_utf16().collect::<Vec<_>>()); let mut o = OPENFILENAMEW { lStructSize: size_of::<OPENFILENAMEW>() as u32, hwndOwner: owner(), lpstrFilter: PCWSTR(fi.as_ptr()), lpstrFile: PWSTR(b.as_mut_ptr()), nMaxFile: b.len() as u32, lpstrTitle: PCWSTR(ti.as_ptr()), Flags: OFN_ALLOWMULTISELECT | OFN_EXPLORER | OFN_FILEMUSTEXIST | OFN_NOCHANGEDIR, ..Default::default() }; if !GetOpenFileNameW(&mut o).as_bool() { return vec![]; }
    let l: Vec<String> = b.split(|c| *c == 0).take_while(|s| !s.is_empty()).map(String::from_utf16_lossy).collect(); if l.len() < 2 { l } else { l[1..].iter().map(|f| format!("{}\\{f}", l[0].trim_end_matches('\\'))).collect() }
} }
fn save_as(title: &str, name: &str, ext: &str, label: &str) -> Option<PathBuf> { unsafe {
    let name: String = name.chars().map(|c| if "\\/:*?\"<>|".contains(c) || c < ' ' { '-' } else { c }).collect(); let mut b = vec![0u16; 1024]; for (a, c) in b.iter_mut().zip(wide(&format!("{name}.{ext}"))) { *a = c; } let (ti, fi, ex) = (wide(title), format!("{label} (*.{ext})\0*.{ext}\0\0").encode_utf16().collect::<Vec<_>>(), wide(ext));
    let mut o = OPENFILENAMEW { lStructSize: size_of::<OPENFILENAMEW>() as u32, hwndOwner: owner(), lpstrFilter: PCWSTR(fi.as_ptr()), lpstrFile: PWSTR(b.as_mut_ptr()), nMaxFile: b.len() as u32, lpstrTitle: PCWSTR(ti.as_ptr()), lpstrDefExt: PCWSTR(ex.as_ptr()), Flags: OFN_OVERWRITEPROMPT | OFN_EXPLORER | OFN_NOCHANGEDIR, ..Default::default() }; if !GetSaveFileNameW(&mut o).as_bool() { return None; } let n = b.iter().position(|c| *c == 0)?; Some(PathBuf::from(String::from_utf16_lossy(&b[..n])))
} }

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn native_wahl() {
        assert!(choose_native("rust/video", "auto", true));
        assert!(!choose_native("builtin/matrix", "auto", true));
        assert!(!choose_native("builtin/matrix", "auto", false));
        assert!(!choose_native("rust/video", "off", true));
        assert!(!choose_native("builtin/matrix", "off", false));
        assert!(choose_native("builtin/matrix", "on", true));
        assert!(choose_native("rust/video", "on", true));
        assert!(!choose_native("rust/video", "on", false));
    }
}
