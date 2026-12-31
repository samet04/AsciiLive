//! Alles, was Windows sonst noch weiß: Netz, Ton, laufender Titel, Auslastung, Autostart, Standort, Sperrbildschirm.
use super::wide;
use crate::support::error as log;
use serde_json::{Value, json};
use std::io::{Read, Write};
use std::sync::{Arc, Mutex, atomic::{AtomicBool, Ordering}};
use windows::Win32::Foundation::*;
use windows::Win32::Media::Audio::*;
use windows::Win32::Networking::WinHttp::*;
use windows::Win32::Storage::FileSystem::GetDiskFreeSpaceExW;
use windows::Win32::System::Com::*;
use windows::Win32::System::Diagnostics::ToolHelp::*;
use windows::Win32::System::Power::{GetSystemPowerStatus, SYSTEM_POWER_STATUS};
use windows::Win32::System::ProcessStatus::*;
use windows::Win32::System::Registry::*;
use windows::Win32::System::SystemInformation::*;
use windows::Win32::System::Threading::*;
use windows::core::{HSTRING, PCWSTR, w};

// ------------------------------------------------------------------ Netz
/// Datei über HTTPS holen; Antwortcode und Inhalt (höchstens `max` Bytes). Weiterleitungen nur mit `follow`.
pub fn http(url: &str, max: usize, follow: bool) -> Result<(i32, Vec<u8>), String> { unsafe {
    let rest = url.strip_prefix("https://").ok_or("nur https")?; let (host, path) = rest.split_once('/').map_or((rest, String::new()), |(h, p)| (h, format!("/{p}"))); let err = |w: &str| format!("{w}: {:?}", GetLastError());
    struct H(*mut std::ffi::c_void); impl Drop for H { fn drop(&mut self) { unsafe { let _ = WinHttpCloseHandle(self.0); } } }
    let s = WinHttpOpen(w!("AsciiLive"), WINHTTP_ACCESS_TYPE_AUTOMATIC_PROXY, PCWSTR::null(), PCWSTR::null(), 0); if s.is_null() { return Err(err("Netz")); } let s = H(s); let _ = WinHttpSetTimeouts(s.0, 10000, 10000, 15000, 20000);
    let c = WinHttpConnect(s.0, PCWSTR(wide(host).as_ptr()), 443, 0); if c.is_null() { return Err(err("Verbindung")); } let c = H(c);
    let r = WinHttpOpenRequest(c.0, w!("GET"), PCWSTR(wide(&path).as_ptr()), PCWSTR::null(), PCWSTR::null(), std::ptr::null(), WINHTTP_FLAG_SECURE); if r.is_null() { return Err(err("Anfrage")); } let r = H(r);
    if !follow { let v = WINHTTP_DISABLE_REDIRECTS.to_ne_bytes(); let _ = WinHttpSetOption(Some(r.0), WINHTTP_OPTION_DISABLE_FEATURE, Some(&v)); }
    WinHttpSendRequest(r.0, None, None, 0, 0, 0).map_err(|e| e.message())?; WinHttpReceiveResponse(r.0, std::ptr::null_mut()).map_err(|e| e.message())?;
    let (mut code, mut n) = (0u32, 4u32); WinHttpQueryHeaders(r.0, WINHTTP_QUERY_STATUS_CODE | WINHTTP_QUERY_FLAG_NUMBER, PCWSTR::null(), Some(&mut code as *mut _ as *mut _), &mut n, std::ptr::null_mut()).map_err(|e| e.message())?;
    let mut out = vec![]; let mut b = vec![0u8; 65536]; loop { let mut n = 0; WinHttpReadData(r.0, b.as_mut_ptr() as *mut _, b.len() as u32, &mut n).map_err(|e| e.message())?; if n == 0 { break; } if out.len() + n as usize > max { return Err("zu groß".into()); } out.extend_from_slice(&b[..n as usize]); }
    Ok((code as i32, out))
} }
pub fn json_get(url: &str) -> Result<Value, String> { let (c, b) = http(url, 4 << 20, true)?; if c != 200 { return Err(format!("HTTP {c}")); } serde_json::from_slice(&b).map_err(|e| e.to_string()) }

// ------------------------------------------------------------------ Spotify-Warteschlange (Loopback)
/// Kleiner Loopback-Server: die Spicetify-Extension postet die Warteschlange als JSON
/// (der neue Spotify-Client hat kein Node, also kann sie nichts selbst schreiben),
/// wir legen sie als queue.json in den BeoSound-Ordner; das Wallpaper liest sie per fetch.
pub fn queue_server(builtin: std::path::PathBuf) {
    std::thread::spawn(move || {
        // Port kann von einer anderen Instanz belegt sein: erneut versuchen, bis wir ihn haben,
        // damit eine Instanz die Bruecke nicht verliert und sie uebernimmt, sobald der Halter endet.
        let l = loop {
            match std::net::TcpListener::bind(("127.0.0.1", 32123)) {
                Ok(l) => break l,
                Err(_) => std::thread::sleep(std::time::Duration::from_secs(5)),
            }
        };
        for stream in l.incoming() {
            let Ok(mut s) = stream else { continue };
            let _ = s.set_read_timeout(Some(std::time::Duration::from_secs(5)));
            let mut buf: Vec<u8> = vec![];
            let mut tmp = [0u8; 2048];
            let head_end = loop {
                let n = match s.read(&mut tmp) { Ok(0) => break usize::MAX, Ok(n) => n, Err(_) => break usize::MAX };
                buf.extend_from_slice(&tmp[..n]);
                if let Some(p) = buf.windows(4).position(|w| w == b"\r\n\r\n") { break p + 4; }
                if buf.len() > 65536 { break usize::MAX; }
            };
            if head_end == usize::MAX { continue; }
            let head = String::from_utf8_lossy(&buf[..head_end]).into_owned();
            let mut lines = head.lines();
            let req = lines.next().unwrap_or("").to_string();
            let len = lines.find_map(|l| l.to_ascii_lowercase().strip_prefix("content-length:").and_then(|v| v.trim().parse::<usize>().ok())).unwrap_or(0);
            while buf.len() < head_end + len {
                let n = match s.read(&mut tmp) { Ok(0) => break, Ok(n) => n, Err(_) => break };
                buf.extend_from_slice(&tmp[..n]);
            }
            let cors = "Access-Control-Allow-Origin: *\r\nAccess-Control-Allow-Methods: POST, OPTIONS\r\nAccess-Control-Allow-Headers: *\r\n";
            if req.starts_with("OPTIONS") { let _ = s.write_all(format!("HTTP/1.1 204 No Content\r\n{cors}Content-Length: 0\r\n\r\n").as_bytes()); continue; }
            if req.starts_with("POST") && req.contains("/beosound-queue") {
                let body = &buf[head_end..head_end + len.min(buf.len().saturating_sub(head_end))];
                let dir = builtin.join("beosound");
                if std::fs::create_dir_all(&dir).is_ok() { let _ = std::fs::write(dir.join("queue.json"), body); }
                let _ = s.write_all(format!("HTTP/1.1 200 OK\r\n{cors}Content-Length: 2\r\n\r\nok").as_bytes());
            } else { let _ = s.write_all(format!("HTTP/1.1 404 Not Found\r\n{cors}Content-Length: 0\r\n\r\n").as_bytes()); }
            let _ = s.flush();
        }
    });
}
pub fn has_proxy() -> bool { unsafe { let mut c = WINHTTP_CURRENT_USER_IE_PROXY_CONFIG::default(); if WinHttpGetIEProxyConfigForCurrentUser(&mut c).is_err() { return false; } let y = !c.lpszProxy.is_null() || !c.lpszAutoConfigUrl.is_null(); for p in [c.lpszProxy, c.lpszProxyBypass, c.lpszAutoConfigUrl] { if !p.is_null() { let _ = GlobalFree(Some(HGLOBAL(p.0 as *mut _))); } } y } }

// ------------------------------------------------------------------ Spicetify-Bruecke (BeoSound)
/// `beosound-queue.js` in die extensions-Zeile von config-xpui.ini bringen: vorhandene Werte
/// behalten und unter [AdditionalOptions] einsetzen (ans Dateiende laende die Zeile unter
/// [Backup], und spicetify ignoriert sie). Rein, damit sie testbar ist.
fn merge_extensions(t: &str) -> String {
    let mut out: Vec<String> = vec![];
    let mut placed = false;
    let mut in_add = false;
    for l in t.lines() {
        let t0 = l.trim_end();
        if !placed && t0.starts_with('[') && t0.ends_with(']') {
            in_add = t0 == "[AdditionalOptions]";
            if in_add { out.push(l.to_string()); continue; }
        }
        if !placed && in_add && l.trim_start().starts_with("extensions") {
            let cur = l.split_once('=').map(|x| x.1.trim()).unwrap_or("");
            let v = if cur.is_empty() { "beosound-queue.js".to_string() } else { format!("{cur}, beosound-queue.js") };
            out.push(format!("extensions            = {v}"));
            placed = true;
            continue;
        }
        if !placed && in_add && t0.is_empty() {
            out.push("extensions            = beosound-queue.js".to_string());
            placed = true;
        }
        out.push(l.to_string());
    }
    if !placed {
        if let Some(i) = out.iter().position(|l| l == "[AdditionalOptions]") { out.insert(i + 1, "extensions            = beosound-queue.js".into()); } else { out.push("extensions = beosound-queue.js".into()); }
    }
    out.join("\n")
}

/// Richtet die Spicetify-Bruecke fuer normale User ein: Extension aus dem Installationsordner
/// nach Spicetify kopieren, Extensions-Liste patchen, apply ausfuehren; fehlt Spicetify selbst,
/// startet der offizielle Installer. Rueckgabe als Status-Schluessel fuer Toasts.
/// force = true bei User-Toggle; false beim Start: dann genuegt es, wenn schon alles registriert ist.
pub fn spicetify_setup(exe_dir: &std::path::Path, force: bool) -> &'static str {
    let app = match std::env::var_os("APPDATA") { Some(a) => std::path::PathBuf::from(a), None => return "n/a" };
    let root = app.join("spicetify");
    let ext_dir = root.join("Extensions");
    let cli = std::path::Path::new(&std::env::var_os("LOCALAPPDATA").unwrap_or_default()).join("spicetify").join("spicetify.exe");
    if !root.exists() {
        std::process::Command::new("powershell")
            .args(["-NoProfile", "-Command", "iwr -useb https://raw.githubusercontent.com/spicetify/cli/main/install.ps1 | iex"])
            .spawn().ok();
        return "installing";
    }
    std::fs::create_dir_all(&ext_dir).ok();
    let ini = root.join("config-xpui.ini");
    let has = std::fs::read_to_string(&ini).map(|t| t.lines().any(|l| l.trim_start().starts_with("extensions") && l.contains("beosound-queue.js"))).unwrap_or(false);
    if has && ext_dir.join("beosound-queue.js").exists() && !force { return "ok"; }
    let src = exe_dir.join("spicetify").join("beosound-queue.js");
    if src.exists() { let _ = std::fs::copy(&src, ext_dir.join("beosound-queue.js")); }
    if let Ok(t) = std::fs::read_to_string(&ini) {
        if !has { let _ = std::fs::write(&ini, merge_extensions(&t)); }
    }
    if cli.exists() { let _ = std::process::Command::new(&cli).arg("apply").spawn(); }
    "ok"
}

// ------------------------------------------------------------------ Ton: 48 Frequenzbänder von dem, was gerade läuft
const N: usize = 2048;
#[derive(Default)]
pub struct Audio { run: Option<Arc<AtomicBool>>, ring: Arc<Mutex<(Vec<f32>, usize, bool, f32)>>, bands: Vec<f32>, gain: f32 }
impl Audio {
    pub fn on(&self) -> bool { self.run.is_some() }
    pub fn start(&mut self) { if self.on() { return; } let run = Arc::new(AtomicBool::new(true)); self.run = Some(run.clone()); self.gain = 1.0; self.bands = vec![0.0; 48]; *self.ring.lock().unwrap() = (vec![0.0; N], 0, false, 48000.0); let ring = self.ring.clone(); std::thread::spawn(move || { if let Err(e) = unsafe { listen(&run, &ring) } { log(&format!("Ton: {e}")); } }); }
    pub fn stop(&mut self) { if let Some(r) = self.run.take() { r.store(false, Ordering::Relaxed); } }
    pub fn read(&mut self) -> String {
        let (mut re, new, rate) = { let mut g = self.ring.lock().unwrap(); let (p, new, rate) = (g.1, std::mem::take(&mut g.2), g.3); ((0..N).map(|i| g.0[(p + i) % N]).collect::<Vec<f32>>(), new, rate) };
        if new {
            for (i, v) in re.iter_mut().enumerate() { *v *= 0.5 - 0.5 * (std::f32::consts::TAU * i as f32 / (N - 1) as f32).cos(); } let mut im = vec![0.0; N]; fft(&mut re, &mut im);
            let raw: Vec<f32> = (0..48).map(|b| { let f = |k: usize| 40.0 * 400f64.powf(k as f64 / 48.0) * N as f64 / rate as f64; let i0 = (f(b) as usize).max(1); let i1 = (f(b + 1) as usize).max(i0 + 1).min(N / 2 - 1); let m = (i0..i1).map(|i| re[i].hypot(im[i]) as f64 / N as f64).fold(0.0, f64::max); (((m * (1.0 + b as f64 * 0.08) + 1e-6).log10() + 4.5) / 4.0).max(0.0) as f32 }).collect();
            let top = raw.iter().copied().fold(0.0, f32::max); self.gain = if top > 0.05 { (self.gain * 0.995).max(top) } else { self.gain * 0.995 }.max(0.3);
            for (b, r) in self.bands.iter_mut().zip(raw) { let v = (r / self.gain).clamp(0.0, 1.0); *b = if v > *b { v } else { *b * 0.85 + v * 0.15 }; }
        } else { for b in &mut self.bands { *b *= 0.9; } }
        format!("{{\"type\":\"audio\",\"bands\":[{}]}}", self.bands.iter().map(|b| format!("{b:.3}")).collect::<Vec<_>>().join(","))
    }
}
fn fft(re: &mut [f32], im: &mut [f32]) {
    let n = re.len(); let mut j = 0; for i in 1..n { let mut b = n >> 1; while j & b != 0 { j ^= b; b >>= 1; } j |= b; if i < j { re.swap(i, j); im.swap(i, j); } }
    let mut l = 2; while l <= n { let a = -std::f32::consts::TAU / l as f32; for k in 0..l / 2 { let (s, c) = (a * k as f32).sin_cos(); let mut i = k; while i < n { let q = i + l / 2; let (x, y) = (re[q] * c - im[q] * s, re[q] * s + im[q] * c); re[q] = re[i] - x; im[q] = im[i] - y; re[i] += x; im[i] += y; i += l; } } l <<= 1; }
}
unsafe fn listen(run: &AtomicBool, ring: &Mutex<(Vec<f32>, usize, bool, f32)>) -> windows::core::Result<()> { unsafe {
    CoInitializeEx(None, COINIT_MULTITHREADED).ok()?; let e: IMMDeviceEnumerator = CoCreateInstance(&MMDeviceEnumerator, None, CLSCTX_ALL)?;
    while run.load(Ordering::Relaxed) {
        let c: IAudioClient = e.GetDefaultAudioEndpoint(eRender, eConsole)?.Activate(CLSCTX_ALL, None)?; let f = c.GetMixFormat()?; let (ch, bits, rate) = ((*f).nChannels.max(1) as usize, (*f).wBitsPerSample, (*f).nSamplesPerSec); c.Initialize(AUDCLNT_SHAREMODE_SHARED, AUDCLNT_STREAMFLAGS_LOOPBACK, 2_000_000, 0, f, None)?; CoTaskMemFree(Some(f as *const _));
        ring.lock().unwrap().3 = rate as f32; let cap: IAudioCaptureClient = c.GetService()?; c.Start()?;
        let end = (|| -> windows::core::Result<()> { while run.load(Ordering::Relaxed) {
            while cap.GetNextPacketSize()? > 0 { let (mut p, mut n, mut fl) = (std::ptr::null_mut(), 0, 0); cap.GetBuffer(&mut p, &mut n, &mut fl, None, None)?; { let mut g = ring.lock().unwrap(); for i in 0..n as usize { let mut s = 0.0; if fl & AUDCLNT_BUFFERFLAGS_SILENT.0 as u32 == 0 { for k in 0..ch { s += if bits == 32 { *(p as *const f32).add(i * ch + k) } else if bits == 16 { *(p as *const i16).add(i * ch + k) as f32 / 32768.0 } else { 0.0 }; } } let q = g.1; g.0[q] = s / ch as f32; g.1 = (q + 1) % N; } g.2 = true; } cap.ReleaseBuffer(n)?; }
            std::thread::sleep(std::time::Duration::from_millis(12)); } Ok(()) })();
        let _ = c.Stop(); if end.is_err() { std::thread::sleep(std::time::Duration::from_secs(1)); } // Ausgabegerät gewechselt: neu ansetzen
    }
    Ok(())
} }

// ------------------------------------------------------------------ Auslastung
fn ft(f: FILETIME) -> u64 { (f.dwHighDateTime as u64) << 32 | f.dwLowDateTime as u64 }
#[derive(Default)]
pub struct Stats { last: (u64, u64) }
impl Stats { pub fn read(&mut self) -> String { unsafe {
    let (mut i, mut k, mut u) = Default::default(); let mut cpu = 0.0; if GetSystemTimes(Some(&mut i), Some(&mut k), Some(&mut u)).is_ok() { let (idle, all) = (ft(i), ft(k) + ft(u)); if self.last.1 > 0 && all > self.last.1 { cpu = 1.0 - (idle - self.last.0) as f64 / (all - self.last.1) as f64; } self.last = (idle, all); }
    let mut m = MEMORYSTATUSEX { dwLength: size_of::<MEMORYSTATUSEX>() as u32, ..Default::default() }; let _ = GlobalMemoryStatusEx(&mut m); let g = |v: u64| v as f64 / 1073741824.0; let (total, used) = (g(m.ullTotalPhys), g(m.ullTotalPhys - m.ullAvailPhys));
    let r = |v: f64, d: i32| { let p = 10f64.powi(d); (v * p).round() / p }; let (mut free, mut size) = (0, 0); let disk = GetDiskFreeSpaceExW(w!("C:\\"), Some(&mut free), Some(&mut size), None).is_ok() && size > 0;
    let mut p = SYSTEM_POWER_STATUS::default(); let _ = GetSystemPowerStatus(&mut p); let bat = p.BatteryFlag & 128 == 0 && p.BatteryLifePercent <= 100;
    json!({ "type": "system", "cpu": r(cpu.clamp(0.0, 1.0), 3), "ram": r(if total > 0.0 { used / total } else { 0.0 }, 3), "ramUsed": r(used, 1), "ramTotal": r(total, 1), "disk": disk.then(|| r(1.0 - free as f64 / size as f64, 3)), "diskFree": disk.then(|| r(g(free), 0)), "battery": bat.then(|| p.BatteryLifePercent as f64 / 100.0), "charging": bat && (p.BatteryFlag & 8 != 0 || p.ACLineStatus == 1) }).to_string()
} } }
/// Eigener Verbrauch samt Browser-Prozessen: (Prozessor % gesamt, davon wir, Speicher MB, davon wir, Prozesse)
#[derive(Default)]
pub struct Perf { last: std::collections::HashMap<u32, u64>, at: Option<std::time::Instant> }
impl Perf { pub fn read(&mut self) -> (f64, f64, f64, f64, usize) { unsafe {
    let me = GetCurrentProcessId(); let mut kids = vec![me]; if let Ok(s) = CreateToolhelp32Snapshot(TH32CS_SNAPPROCESS, 0) { let mut all = vec![]; let mut e = PROCESSENTRY32W { dwSize: size_of::<PROCESSENTRY32W>() as u32, ..Default::default() }; if Process32FirstW(s, &mut e).is_ok() { loop { all.push((e.th32ProcessID, e.th32ParentProcessID)); if Process32NextW(s, &mut e).is_err() { break; } } } let _ = CloseHandle(s); let mut i = 0; while i < kids.len() { let p = kids[i]; kids.extend(all.iter().filter(|a| a.1 == p && a.0 != p).map(|a| a.0).filter(|c| !kids.contains(c)).collect::<Vec<_>>()); i += 1; } }
    let dt = self.at.map_or(0.0, |a| a.elapsed().as_secs_f64()); self.at = Some(std::time::Instant::now()); let mut si = SYSTEM_INFO::default(); GetSystemInfo(&mut si); let cores = si.dwNumberOfProcessors.max(1) as f64; let (mut o, mut now) = ((0.0, 0.0, 0.0, 0.0, 0), std::collections::HashMap::new());
    for p in kids { let Ok(h) = OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, false, p) else { continue }; let (mut a, mut b, mut k, mut u) = Default::default(); let t = if GetProcessTimes(h, &mut a, &mut b, &mut k, &mut u).is_ok() { ft(k) + ft(u) } else { 0 }; let c = self.last.get(&p).filter(|_| dt > 0.0).map_or(0.0, |l| t.saturating_sub(*l) as f64 / 1e7 / dt / cores * 100.0); now.insert(p, t); let mut m = PROCESS_MEMORY_COUNTERS_EX::default(); let _ = GetProcessMemoryInfo(h, &mut m as *mut _ as *mut _, size_of::<PROCESS_MEMORY_COUNTERS_EX>() as u32); let _ = CloseHandle(h); let mb = m.PrivateUsage as f64 / 1048576.0; o.0 += c; o.2 += mb; o.4 += 1; if p == me { o.1 = c; o.3 = mb; } }
    self.last = now; o
} } }

// ------------------------------------------------------------------ Registrierung
fn reg(path: PCWSTR, name: PCWSTR, kind: REG_ROUTINE_FLAGS) -> Option<Vec<u8>> { unsafe { let mut n = 0; if RegGetValueW(HKEY_CURRENT_USER, path, name, kind, None, None, Some(&mut n)).is_err() { return None; } let mut b = vec![0u8; n as usize]; RegGetValueW(HKEY_CURRENT_USER, path, name, kind, None, Some(b.as_mut_ptr() as *mut _), Some(&mut n)).is_ok().then_some(b) } }
fn dword(path: PCWSTR, name: PCWSTR) -> Option<u32> { reg(path, name, RRF_RT_REG_DWORD).map(|b| u32::from_ne_bytes(b[..4].try_into().unwrap())) }
const DESK: PCWSTR = w!("Control Panel\\Desktop");
pub fn desktop_value(n: &str) -> Option<String> { reg(DESK, PCWSTR(wide(n).as_ptr()), RRF_RT_REG_SZ).map(|b| String::from_utf16_lossy(&b.chunks_exact(2).map(|c| u16::from_ne_bytes([c[0], c[1]])).take_while(|c| *c != 0).collect::<Vec<_>>())) }
pub fn set_desktop_value(n: &str, v: Option<&str>) { unsafe { let n = wide(n); match v { Some(v) => { let v = wide(v); let _ = RegSetKeyValueW(HKEY_CURRENT_USER, DESK, PCWSTR(n.as_ptr()), REG_SZ.0, Some(v.as_ptr() as *const _), (v.len() * 2) as u32); } None => { let _ = RegDeleteKeyValueW(HKEY_CURRENT_USER, DESK, PCWSTR(n.as_ptr())); } } } }
const RUN: PCWSTR = w!("Software\\Microsoft\\Windows\\CurrentVersion\\Run");
pub fn autostart() -> bool { reg(RUN, w!("AsciiLive"), RRF_RT_REG_SZ).is_some() }
pub fn set_autostart(on: bool) -> Result<(), String> { unsafe { if on { let v = wide(&format!("\"{}\" --tray", std::env::current_exe().map_err(|e| e.to_string())?.display())); RegSetKeyValueW(HKEY_CURRENT_USER, RUN, w!("AsciiLive"), REG_SZ.0, Some(v.as_ptr() as *const _), (v.len() * 2) as u32).ok().map_err(|e| e.message()) } else { let _ = RegDeleteKeyValueW(HKEY_CURRENT_USER, RUN, w!("AsciiLive")); Ok(()) } } }
pub fn accent() -> String { let v = dword(w!("Software\\Microsoft\\Windows\\DWM"), w!("AccentColor")).unwrap_or(0xffd47800); format!("#{:02x}{:02x}{:02x}", v & 255, v >> 8 & 255, v >> 16 & 255) }
pub fn language() -> String { let mut b = [0u16; 85]; let n = unsafe { windows::Win32::Globalization::GetUserDefaultLocaleName(&mut b) }; String::from_utf16_lossy(&b[..(n.max(1) - 1) as usize]) }

// ------------------------------------------------------------------ laufender Titel, Standort, Sperrbildschirm (WinRT)
#[derive(Default)]
pub struct Media { key: String, art: Option<String> }
pub fn media(m: &mut Media) -> Value { let none = json!({ "type": "media", "title": "" }); read_media(m).unwrap_or(none) }
fn read_media(m: &mut Media) -> Option<Value> {
    use windows::Media::Control::*; let all = GlobalSystemMediaTransportControlsSessionManager::RequestAsync().ok()?.join().ok()?; let plays = |s: &GlobalSystemMediaTransportControlsSession| s.GetPlaybackInfo().and_then(|i| i.PlaybackStatus()).is_ok_and(|p| p == GlobalSystemMediaTransportControlsSessionPlaybackStatus::Playing);
    let cur = all.GetCurrentSession().ok(); let s = match cur { Some(c) if plays(&c) => c, c => all.GetSessions().ok().and_then(|l| (0..l.Size().unwrap_or(0)).filter_map(|i| l.GetAt(i).ok()).find(|s| plays(s))).or(c)? };
    let p = s.TryGetMediaPropertiesAsync().ok()?.join().ok()?; let title = p.Title().ok()?.to_string(); if title.trim().is_empty() { return None; } let mut artist = p.Artist().map(|a| a.to_string()).unwrap_or_default(); if artist.trim().is_empty() { artist = p.AlbumArtist().map(|a| a.to_string()).unwrap_or_default(); } let album = p.AlbumTitle().map(|a| a.to_string()).unwrap_or_default();
    let playing = plays(&s); let (mut pos, mut dur) = (0.0, 0.0); if let Ok(t) = s.GetTimelineProperties() { let q = |v: windows::core::Result<windows::Foundation::TimeSpan>| v.map_or(0, |v| v.Duration) as f64 / 1e7; let a = q(t.StartTime()); dur = (q(t.EndTime()) - a).max(0.0); pos = (q(t.Position()) - a).max(0.0); if let (true, Ok(u)) = (playing, t.LastUpdatedTime()) { let now = std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).map_or(0.0, |d| d.as_secs_f64()); let since = now - (u.UniversalTime as f64 / 1e7 - 11644473600.0); if since > 0.0 && since < 36000.0 { pos += since; } } if dur > 0.0 { pos = pos.min(dur); } }
    let key = format!("{title}|{artist}|{album}"); let mut o = json!({ "type": "media", "title": title, "artist": artist, "album": album, "playing": playing, "pos": (pos * 10.0).round() / 10.0, "dur": (dur * 10.0).round() / 10.0 });
    if key != m.key { m.art = p.Thumbnail().ok().and_then(|t| art(&t)); m.key = key; o["art"] = m.art.clone().into(); } Some(o)
}
/// Albumbild auf 64 x 64 Punkte verkleinert, rohe RGB-Werte in Base64
fn art(t: &windows::Storage::Streams::IRandomAccessStreamReference) -> Option<String> {
    let s = t.OpenReadAsync().ok()?.join().ok()?; let n = s.Size().ok()?.min(8 << 20) as u32; let r = windows::Storage::Streams::DataReader::CreateDataReader(&s).ok()?; r.LoadAsync(n).ok()?.join().ok()?; let mut b = vec![0u8; n as usize]; r.ReadBytes(&mut b).ok()?;
    let i = image::load_from_memory(&b).ok()?.into_rgb8(); let q = i.width().min(i.height()); let i = image::imageops::crop_imm(&i, (i.width() - q) / 2, (i.height() - q) / 2, q, q).to_image(); Some(base64(&image::imageops::resize(&i, 64, 64, image::imageops::FilterType::CatmullRom)))
}
fn base64(d: &[u8]) -> String { const T: &[u8] = b"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/"; d.chunks(3).flat_map(|c| { let v = (c[0] as u32) << 16 | (*c.get(1).unwrap_or(&0) as u32) << 8 | *c.get(2).unwrap_or(&0) as u32; (0..4).map(move |i| if i <= c.len() { T[(v >> (18 - 6 * i) & 63) as usize] as char } else { '=' }) }).collect() }
pub fn unbase64(t: &str) -> Vec<u8> { let (mut o, mut a, mut n) = (vec![], 0u32, 0); for b in t.bytes() { let v = match b { b'A'..=b'Z' => b - 65, b'a'..=b'z' => b - 71, b'0'..=b'9' => b + 4, b'+' => 62, b'/' => 63, _ => continue }; a = a << 6 | v as u32; n += 6; if n >= 8 { n -= 8; o.push((a >> n) as u8); } } o }
/// Standort auf rund 10 km gerundet; Err(true) = nicht erlaubt
pub fn locate() -> Result<(f64, f64), bool> {
    use windows::Devices::Geolocation::*; let go = || -> windows::core::Result<Option<(f64, f64)>> { if Geolocator::RequestAccessAsync()?.join()? != GeolocationAccessStatus::Allowed { return Ok(None); } let g = Geolocator::new()?; let p = g.GetGeopositionAsync()?.join()?.Coordinate()?.Point()?.Position()?; let r = |v: f64| (v * 10.0).round() / 10.0; Ok(Some((r(p.Latitude), r(p.Longitude)))) };
    match go() { Ok(Some(p)) => Ok(p), Ok(None) => Err(true), Err(e) => { log(&format!("Standort: {e}")); Err(false) } }
}
pub fn lock_screen(file: &std::path::Path) -> Result<(), String> { let go = || -> windows::core::Result<()> { let f = windows::Storage::StorageFile::GetFileFromPathAsync(&HSTRING::from(file.as_os_str()))?.join()?; windows::System::UserProfile::LockScreen::SetImageFileAsync(&f)?.join() }; go().map_err(|e| e.message()) }

// ------------------------------------------------------------------ für das Protokoll
fn local(name: PCWSTR) -> String { unsafe { let mut b = [0u16; 128]; let mut n = 256; if RegGetValueW(HKEY_LOCAL_MACHINE, w!("SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion"), name, RRF_RT_REG_SZ, None, Some(b.as_mut_ptr() as *mut _), Some(&mut n)).is_err() { return String::new(); } String::from_utf16_lossy(&b[..(n as usize / 2).saturating_sub(1)]) } }
/// Windows-Fassung, Prozessor, Speicher, Sprache
pub fn describe() -> String { unsafe {
    let mut u = 0u32; let mut n = 4; let _ = RegGetValueW(HKEY_LOCAL_MACHINE, w!("SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion"), w!("UBR"), RRF_RT_REG_DWORD, None, Some(&mut u as *mut _ as *mut _), Some(&mut n)); let mut si = SYSTEM_INFO::default(); GetSystemInfo(&mut si); let mut m = MEMORYSTATUSEX { dwLength: size_of::<MEMORYSTATUSEX>() as u32, ..Default::default() }; let _ = GlobalMemoryStatusEx(&mut m);
    let mut b = [0u16; 128]; let mut n = 256; let cpu = if RegGetValueW(HKEY_LOCAL_MACHINE, w!("HARDWARE\\DESCRIPTION\\System\\CentralProcessor\\0"), w!("ProcessorNameString"), RRF_RT_REG_SZ, None, Some(b.as_mut_ptr() as *mut _), Some(&mut n)).is_ok() { String::from_utf16_lossy(&b[..(n as usize / 2).saturating_sub(1)]) } else { "?".into() };
    let mut p = SYSTEM_POWER_STATUS::default(); let _ = GetSystemPowerStatus(&mut p); format!("Windows: {} {} (Build {}.{u}) | Sprache {} | {}, {} Kerne | {:.0} GB Speicher | {}", local(w!("ProductName")), local(w!("DisplayVersion")), local(w!("CurrentBuildNumber")), language(), cpu.trim(), si.dwNumberOfProcessors, m.ullTotalPhys as f64 / 1073741824.0, if p.ACLineStatus == 0 { "auf Akku" } else { "am Strom" })
} }
/// Schreibt bei einem Absturz außerhalb von Rust (Treiber, V8) noch Art und Ort ins Protokoll
pub fn watch_crashes() { use windows::Win32::System::Diagnostics::Debug::*; use windows::Win32::System::LibraryLoader::*;
    unsafe extern "system" fn dying(p: *const EXCEPTION_POINTERS) -> i32 { unsafe { if let Some(r) = p.as_ref().and_then(|p| p.ExceptionRecord.as_ref()) { let mut m = HMODULE::default(); let mut name = String::from("?"); let mut off = r.ExceptionAddress as usize; if GetModuleHandleExW(GET_MODULE_HANDLE_EX_FLAG_FROM_ADDRESS | GET_MODULE_HANDLE_EX_FLAG_UNCHANGED_REFCOUNT, PCWSTR(r.ExceptionAddress as *const u16), &mut m).is_ok() { let mut b = [0u16; 260]; let n = GetModuleFileNameW(Some(m), &mut b); name = String::from_utf16_lossy(&b[..n as usize]).rsplit('\\').next().unwrap_or("?").into(); off -= m.0 as usize; } log(&format!("ABSTURZ {:#x} in {name}+{off:#x}, Thread {}", r.ExceptionCode.0, GetCurrentThreadId())); } } 0 }
    unsafe { SetUnhandledExceptionFilter(Some(dying)); } }

#[cfg(test)]
mod tests {
    use super::merge_extensions;
    #[test] fn vorhandene_extensions_bleiben() {
        let t = "[AdditionalOptions]\nfoo = 1\nextensions            = marketplace.js\n[Patch]\n";
        let o = merge_extensions(t);
        assert!(o.contains("extensions            = marketplace.js, beosound-queue.js"), "{o}");
        assert!(o.lines().position(|l| l == "[Patch]").unwrap() > o.lines().position(|l| l.contains("beosound-queue.js")).unwrap());
    }
    #[test] fn leere_zeile_wird_ergaenzt() {
        let t = "[AdditionalOptions]\nfoo = 1\n\n[Patch]\n";
        let o = merge_extensions(t);
        let i = o.lines().position(|l| l == "extensions            = beosound-queue.js").expect("zeile fehlt");
        assert!(i < o.lines().position(|l| l == "[Patch]").unwrap());
    }
    #[test] fn ohne_abschnitt_angebotene_loesung() {
        let o = merge_extensions("foo = 1\n");
        assert!(o.ends_with("extensions = beosound-queue.js"), "{o}");
    }
}
