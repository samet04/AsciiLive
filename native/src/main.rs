#![cfg_attr(windows, windows_subsystem = "windows")]
mod engine;
#[cfg_attr(not(windows), allow(dead_code))]
mod library;
mod net;
#[cfg_attr(not(windows), allow(dead_code))]
mod settings;
#[cfg_attr(not(windows), allow(dead_code))]
mod support;
#[cfg_attr(not(windows), allow(dead_code))]
mod texts;
#[cfg(windows)]
mod win;
use engine::{Event, Msg, Options, Scene};
use std::sync::mpsc::channel;

fn arg(name: &str) -> Option<String> { let a: Vec<String> = std::env::args().collect(); a.iter().position(|x| x == name).and_then(|i| a.get(i + 1).cloned()) }

/// Native Wallpaper ohne Fenster: `--native video --video PATH [--size 1600x900] [--seconds 3] [--png datei]`
fn native_render(id: String) {
    let size = arg("--size").and_then(|s| s.split_once('x').map(|(a, b)| (a.parse().unwrap_or(1600), b.parse().unwrap_or(900)))).unwrap_or((1600, 900));
    let video = arg("--video");
    engine::init();
    if let Err(e) = engine::egl() { println!("FEHLER {e}"); return; }
    let mut wall = match engine::native::wallpaper::spawn(&id, video.as_deref(), size) { Ok(w) => w, Err(e) => { println!("FEHLER {e}"); return; } };
    let chars: Vec<char> = engine::native::GLYPH_RAMP.chars().collect();
    let atlas = engine::native::atlas::build(8, &chars, &["cascadia mono", "consolas", "ms gothic"]);
    let e = engine::egl().unwrap();
    let mut renderer = match engine::native::render::Renderer::new(&e.gl, &atlas, None) { Ok(r) => r, Err(e) => { println!("FEHLER {e}"); return; } };
    if arg("--dbg").is_some() { println!("gl nach new: {:x}", unsafe { (e.gl.GetError)() }); }
    renderer.resize(&e.gl, size.0 as u32, size.1 as u32, 8);
    if arg("--dbg").is_some() { println!("gl nach resize: {:x}", unsafe { (e.gl.GetError)() }); }
    if arg("--gridfill").is_some() {
        let g = wall.grid_mut();
        for i in 0..g.chars.len() {
            g.chars[i] = (i % engine::native::GLYPH_RAMP.len()) as u16;
            g.rgba[i] = 0xffc0c0c0u32;
        }
        let d = engine::native::render::instance_data(wall.grid(), &atlas);
        if arg("--dbg").is_some() { println!("inst[0..4]: {:08x} {:08x}", d[0], d[1]); }
        renderer.draw(&e.gl, wall.grid(), &atlas);
        if arg("--dbg").is_some() { println!("gl nach draw: {:x}", unsafe { (e.gl.GetError)() }); }
        let (w, h, d) = renderer.shot(&e.gl);
        if arg("--dbg").is_some() {
            let nz = d.iter().step_by(4).filter(|&&a| a > 8).count();
            println!("alpha>8: {nz} von {}", (w as usize) * (h as usize));
        }
        if let Some(f) = arg("--png") {
            image::save_buffer(&f, &d, w, h, image::ColorType::Rgba8).unwrap();
        }
        println!("{id}: gridfill");
        return;
    }
    let secs: f64 = arg("--seconds").and_then(|s| s.parse().ok()).unwrap_or(3.0);
    let mut n = 0u32;
    let t0 = std::time::Instant::now();
    let mut last = t0;
    while t0.elapsed().as_secs_f64() < secs {
        let now = std::time::Instant::now();
        wall.tick(now.duration_since(last).as_secs_f64(), false);
        last = now;
        renderer.draw(&e.gl, wall.grid(), &atlas);
        n += 1;
    }
    println!("{id}: {n} Bilder/s, {}/{} Frames", wall.frames(), n);
    if let Some(f) = arg("--png") {
        let (w, h, d) = renderer.shot(&e.gl);
        image::save_buffer(&f, &d, w, h, image::ColorType::Rgba8).unwrap();
    }
}

/// Szene ohne Fenster laufen lassen: `--render <id> [--size 1600x900] [--dpr 1] [--query "…"] [--seconds 3] [--sim 8] [--png datei]`
fn render(id: String) {
    let size = arg("--size").and_then(|s| s.split_once('x').map(|(a, b)| (a.parse().unwrap(), b.parse().unwrap()))).unwrap_or((1600, 900));
    let root = arg("--root").unwrap_or("wallpapers".into()); let q = arg("--query").unwrap_or("lang=en".into()); let secs: f64 = arg("--seconds").and_then(|s| s.parse().ok()).unwrap_or(3.0);
    engine::init(); match engine::egl() { Ok(e) => println!("Grafik: {}", e.info), Err(e) => { println!("FEHLER {e}"); return; } }
    // `--wechsel n`: alles nacheinander in derselben Szene, wächst der Speicher?
    if let Some(n) = arg("--wechsel").and_then(|n| n.parse::<usize>().ok()) {
        let url = |id: &str| format!("https://app.asciilive.example/{id}/index.html?{q}"); let ids: Vec<&str> = id.split(',').collect(); let (tx, rx) = channel();
        let s = Scene::start(Options { root: root.into(), url: url(ids[0]), size, dpr: 1.0, window: None, store: std::env::temp_dir().join("asciilive-store.json"), direct: true, composed: false }, move |e| if let Event::Loaded = e { let _ = tx.send(()); });
        for r in 0..n { for id in &ids { s.send(Msg::Go(url(id))); let _ = rx.recv_timeout(std::time::Duration::from_secs(20)); std::thread::sleep(std::time::Duration::from_millis(400)); } println!("Runde {r}: {}", mem()); } s.stop(); println!("beendet: {}", mem()); return;
    }
    // `--zugleich n`: n Szenen auf einmal wie auf n Monitoren, dabei ständig wechseln
    if let Some(n) = arg("--zugleich").and_then(|n| n.parse::<usize>().ok()) {
        let url = |id: &str| format!("https://app.asciilive.example/{id}/index.html?{q}"); let ids: Vec<&str> = id.split(',').collect(); let (tx, rx) = channel(); let mut on = vec![];
        for i in 0..n { let tx = tx.clone(); on.push(Scene::start(Options { root: root.clone().into(), url: url(ids[i % ids.len()]), size: (size.0 - 40 * i as i32, size.1), dpr: 1.0, window: None, store: std::env::temp_dir().join("asciilive-store.json"), direct: true, composed: false }, move |e| { let _ = tx.send((i, match e { Event::Loaded => None, Event::Failed(t) | Event::Log(2, t) => Some(t), _ => return })); })); }
        let t = std::time::Instant::now(); let (mut k, mut good, mut bad) = (0, 0, 0); while t.elapsed().as_secs_f64() < secs { std::thread::sleep(std::time::Duration::from_millis(250)); k += 1; let i = k % n; if k % 7 == 0 { let s = on.remove(i); s.stop(); let tx = tx.clone(); on.insert(i, Scene::start(Options { root: root.clone().into(), url: url(ids[k % ids.len()]), size, dpr: 1.0, window: None, store: std::env::temp_dir().join("asciilive-store.json"), direct: true, composed: false }, move |e| { let _ = tx.send((i, match e { Event::Loaded => None, Event::Failed(t) | Event::Log(2, t) => Some(t), _ => return })); })); } else { on[i].send(Msg::Go(url(ids[k % ids.len()]))); } for (_, r) in rx.try_iter() { match r { None => good += 1, Some(t) => { bad += 1; println!("FEHLER {t}"); } } } }
        for s in on { s.stop(); } println!("zugleich: {n} Szenen, {k} Wechsel, {good} geladen, {bad} Fehler, {}", mem()); return;
    }
    for id in id.split(',') {
        let (tx, rx) = channel(); let me = id.to_string();
        let s = Scene::start(Options { root: root.clone().into(), url: format!("https://app.asciilive.example/{id}/index.html?{q}"), size, dpr: arg("--dpr").and_then(|s| s.parse().ok()).unwrap_or(1.0), window: None, store: std::env::temp_dir().join("asciilive-store.json"), direct: arg("--direct").is_none(), composed: false }, move |e| match e { Event::Loaded => { let _ = tx.send(()); } Event::Failed(t) => println!("FEHLER {me} {t}"), Event::Log(k, t) => println!("{} {me} {t}", ["log", "WARN", "FEHLER"][k as usize]), Event::Post(_) => {} });
        if rx.recv_timeout(std::time::Duration::from_secs(20)).is_err() { println!("FEHLER {id} kein Bild"); }
        if let Some(t) = arg("--sim") { let (a, b) = channel(); s.send(Msg::Eval(format!("AsciiLive._sim({t})"), a)); let r = b.recv().unwrap_or_default(); if r != "undefined" { println!("{r}"); } }
        if let Some(c) = arg("--eval") { let (a, b) = channel(); s.send(Msg::Eval(c, a)); println!("{}", b.recv().unwrap_or_default()); }
        let st = |s: &Scene| { let (a, b) = channel(); s.send(Msg::Stats(a)); b.recv().unwrap_or_default() };
        let a = st(&s); let c0 = cpu(); let t0 = threads(); std::thread::sleep(std::time::Duration::from_secs_f64(secs)); let b = st(&s); let n = (b.frames - a.frames).max(1) as f64;
        println!("{id}: {:.1} Bilder/s, {:.2} ms pro Bild (Skript {:.2}), Prozessor {:.0} %, JS-Speicher {:.0} MB, erstes Bild {:.0} ms", n / secs, (b.busy_ms - a.busy_ms) / n, (b.js_ms - a.js_ms) / n, (cpu() - c0) / secs * 100.0, b.heap_mb, b.first_ms); println!("    {}  {}", mem(), threads().iter().map(|(k, v)| format!("{k} {:.0} %", (v - t0.get(k).unwrap_or(&0.0)) / secs * 100.0)).collect::<Vec<_>>().join(", "));
        if let Some(f) = arg("--png") { let (a, r) = channel(); s.send(Msg::Shot(a)); if let Ok((w, h, d)) = r.recv() { let f = f.replace("{}", id); image::save_buffer(&f, &d, w as u32, h as u32, image::ColorType::Rgba8).unwrap(); } }
        if let Some(f) = arg("--fenster") { let (a, r) = channel(); s.send(Msg::Window(a)); if let Ok(d) = r.recv() { image::save_buffer(f.replace("{}", id), &d, size.0 as u32, size.1 as u32, image::ColorType::Rgba8).unwrap(); } }
        s.stop();
    }
}
fn cpu() -> f64 { std::fs::read_to_string("/proc/self/stat").ok().and_then(|t| { let v: Vec<&str> = t.rsplit(") ").next()?.split(' ').collect(); Some((v[11].parse::<f64>().ok()? + v[12].parse::<f64>().ok()?) / 100.0) }).unwrap_or(0.0) }

fn threads() -> std::collections::BTreeMap<String, f64> { let mut m = std::collections::BTreeMap::new(); for d in std::fs::read_dir("/proc/self/task").into_iter().flatten().flatten() { if let Ok(t) = std::fs::read_to_string(d.path().join("stat")) { if let Some((a, b)) = t.rsplit_once(") ") { let v: Vec<&str> = b.split(' ').collect(); let n = a.split_once('(').map_or("", |x| x.1).split('-').next().unwrap_or("").to_string(); *m.entry(n).or_insert(0.0) += (v[11].parse::<f64>().unwrap_or(0.0) + v[12].parse::<f64>().unwrap_or(0.0)) / 100.0; } } } m }
fn mem() -> String { std::fs::read_to_string("/proc/self/status").unwrap_or_default().lines().filter(|l| l.starts_with("RssAnon") || l.starts_with("VmRSS")).map(|l| l.split_whitespace().take(2).collect::<Vec<_>>().join(" ")).collect::<Vec<_>>().join("  ") }

fn main() {
    if let Some(id) = arg("--render") { render(id); return; }
    if let Some(id) = arg("--native") { native_render(id); return; }
    #[cfg(windows)]
    win::run();
}
