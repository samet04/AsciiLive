//! Nativer Wallpaper-Motor am Fenster: eigener Zeichen-Thread mit Befehlskanal.
//! Der Thread besitzt EGL-Kontext und Renderer; Groesse/Pause/Stop kommen per Kanal.
use crate::engine::{self, native};
use std::sync::mpsc::{self, Receiver, Sender};
use std::thread::JoinHandle;
use std::time::{Duration, Instant};
use windows::Win32::Foundation::HWND;

enum Cmd { Resize(u32, u32, f64), Pause(bool), Stop }

/// Ein natives Wallpaper, das in einem eigenen Thread am Host-Fenster rendert.
pub struct RustHost { tx: Sender<Cmd>, join: Option<JoinHandle<()>> }

impl RustHost {
    /// Startet das native Wallpaper `id` am Fenster `hwnd`. Ein Fehler (z. B. fehlendes Video)
    /// kommt als Result zurueck; der Thread lebt erst nach dem Ok.
    pub fn start(hwnd: HWND, id: &str, video: Option<&str>, size: (i32, i32), dpr: f64) -> Result<RustHost, String> {
        let (tx, rx) = mpsc::channel::<Cmd>();
        let (ack, ready) = mpsc::channel::<Result<(), String>>();
        let name = id.to_string();
        let vid = video.map(str::to_string);
        let win = hwnd.0 as isize;
        let join = std::thread::spawn(move || unsafe { run(HWND(win as *mut _), &name, vid.as_deref(), size, dpr, rx, ack) });
        match ready.recv_timeout(Duration::from_secs(10)) {
            Ok(Ok(())) => Ok(RustHost { tx, join: Some(join) }),
            Ok(Err(e)) => { let _ = join.join(); Err(e) }
            Err(_) => { let _ = tx.send(Cmd::Stop); let _ = join.join(); Err("nativer Motor startet nicht (Zeitueberschreitung)".into()) }
        }
    }
    pub fn resize(&self, w: i32, h: i32, dpr: f32) { let _ = self.tx.send(Cmd::Resize(w.max(1) as u32, h.max(1) as u32, dpr as f64)); }
    pub fn pause(&self, p: bool) { let _ = self.tx.send(Cmd::Pause(p)); }
    pub fn stop(&mut self) { let _ = self.tx.send(Cmd::Stop); if let Some(j) = self.join.take() { let _ = j.join(); } }
}

/// Lebt im Host-Thread: baut Motor, meldet Erfolg, dann Takt/Zeichnen bis Stop.
unsafe fn run(hwnd: HWND, id: &str, video: Option<&str>, size: (i32, i32), dpr: f64, rx: Receiver<Cmd>, ack: Sender<Result<(), String>>) {
    let e = match engine::egl() { Ok(e) => e, Err(e) => { let _ = ack.send(Err(e)); return; } };
    let chars: Vec<char> = native::GLYPH_RAMP.chars().collect();
    let atlas = native::atlas::build(8, &chars, &["cascadia mono", "consolas", "ms gothic"]);
    let mut renderer = match native::render::Renderer::new(&e.gl, &atlas, Some(hwnd.0 as isize)) { Ok(r) => r, Err(e) => { let _ = ack.send(Err(e)); return; } };
    let mut wall: Box<dyn native::wallpaper::Native> = match native::wallpaper::spawn(id, video, size) { Ok(w) => w, Err(e) => { let _ = ack.send(Err(e)); return; } };
    let (w, h) = (size.0.max(1) as u32, size.1.max(1) as u32);
    renderer.resize(&e.gl, w, h, native::wallpaper::cell_for(w, h, dpr).2);
    let _ = ack.send(Ok(()));
    let mut paused = false;
    let mut dirty = true;
    let mut drawn = usize::MAX;
    let mut last = Instant::now();
    loop {
        while let Ok(c) = rx.try_recv() {
            match c {
                Cmd::Resize(w, h, d) => { wall.resize(w, h, d); let (_, _, cell) = native::wallpaper::cell_for(w, h, d); renderer.resize(&e.gl, w, h, cell); dirty = true; }
                Cmd::Pause(p) => { paused = p; dirty = true; }
                Cmd::Stop => return,
            }
        }
        let now = Instant::now();
        let dt = now.duration_since(last).as_secs_f64();
        last = now;
        wall.tick(dt, paused);
        // nur zeichnen, wenn sich etwas geaendert hat; sonst schlafen (schont GPU und CPU)
        if dirty || wall.frames() != drawn {
            renderer.draw(&e.gl, wall.grid(), &atlas);
            drawn = wall.frames();
            dirty = false;
        } else {
            std::thread::sleep(std::time::Duration::from_millis(8));
        }
    }
}