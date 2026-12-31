//! Schriften: sucht die Dateien des Systems, misst und zeichnet Text als Deckungsmaske.
use std::collections::HashMap;
use std::path::PathBuf;
use swash::scale::{ScaleContext, outline::Outline};
use swash::zeno::{Command, Mask, Vector};
use swash::{FontRef, tag_from_bytes};

/// Eine Schriftdatei; liegt nur als Abbild der Datei im Speicher.
struct Face { data: memmap2::Mmap, index: usize, synth_bold: bool, weight: Option<f32> }
impl Face { fn font(&self) -> FontRef<'_> { FontRef::from_index(&self.data, self.index).unwrap() } }

#[derive(Clone)]
pub struct Font { pub size: f32, faces: Vec<usize>, bold: bool }

#[derive(Default)]
pub struct Metrics { pub width: f32, pub ascent: f32, pub descent: f32, pub left: f32, pub right: f32, pub em_ascent: f32, pub em_descent: f32 }

/// Deckung 0..255 mit Lage auf der Zeichenfläche
pub struct Coverage { pub x: i32, pub y: i32, pub w: u32, pub h: u32, pub data: Vec<u8> }

pub struct Fonts { faces: Vec<Face>, by_key: HashMap<(String, bool), Option<usize>>, dirs: Vec<PathBuf>, ctx: ScaleContext, fallback: HashMap<(char, bool), Option<usize>> }

/// Name im CSS → mögliche Dateien (normal, fett)
const FILES: &[(&str, &[&str], &[&str])] = &[
    ("cascadia mono", &["CascadiaMono.ttf"], &["CascadiaMono.ttf"]), ("cascadia code", &["CascadiaCode.ttf"], &["CascadiaCode.ttf"]),
    ("consolas", &["consola.ttf"], &["consolab.ttf"]), ("courier new", &["cour.ttf"], &["courbd.ttf"]),
    ("dejavu sans mono", &["DejaVuSansMono.ttf"], &["DejaVuSansMono-Bold.ttf"]), ("inter", &["Inter.ttf", "Inter-Regular.ttf"], &["Inter.ttf", "Inter-Bold.ttf"]),
    ("segoe ui", &["segoeui.ttf"], &["segoeuib.ttf"]), ("segoe ui black", &["seguibl.ttf"], &["seguibl.ttf"]), ("arial black", &["ariblk.ttf"], &["ariblk.ttf"]),
    ("arial", &["arial.ttf"], &["arialbd.ttf"]), ("arial narrow bold", &["ARIALNB.TTF"], &["ARIALNB.TTF"]), ("impact", &["impact.ttf"], &["impact.ttf"]), ("haettenschweiler", &["HATTEN.TTF"], &["HATTEN.TTF"]),
    ("georgia", &["georgia.ttf"], &["georgiab.ttf"]), ("times new roman", &["times.ttf"], &["timesbd.ttf"]), ("segoe script", &["segoesc.ttf"], &["segoescb.ttf"]), ("brush script mt", &["BRUSHSCI.TTF"], &["BRUSHSCI.TTF"]),
    ("segoe ui symbol", &["seguisym.ttf"], &["seguisym.ttf"]), ("ms gothic", &["msgothic.ttc"], &["msgothic.ttc"]), ("malgun gothic", &["malgun.ttf"], &["malgunbd.ttf"]), ("microsoft yahei", &["msyh.ttc"], &["msyhbd.ttc"]),
    ("dejavu sans", &["DejaVuSans.ttf"], &["DejaVuSans-Bold.ttf"]), ("dejavu serif", &["DejaVuSerif.ttf"], &["DejaVuSerif-Bold.ttf"]),
];
const GENERIC: &[(&str, &[&str])] = &[("monospace", &["consolas", "courier new", "dejavu sans mono"]), ("sans-serif", &["segoe ui", "arial", "dejavu sans"]), ("serif", &["times new roman", "dejavu serif"]), ("cursive", &["segoe script", "dejavu serif"])];
const LAST: &[&str] = &["consolas", "dejavu sans mono", "segoe ui symbol", "segoe ui", "ms gothic", "malgun gothic", "microsoft yahei", "dejavu sans"];

impl Fonts {
    pub fn new() -> Fonts {
        let mut dirs = vec![];
        if cfg!(windows) {
            dirs.push(PathBuf::from(std::env::var_os("WINDIR").unwrap_or("C:\\Windows".into())).join("Fonts"));
            if let Some(l) = std::env::var_os("LOCALAPPDATA") { dirs.push(PathBuf::from(l).join("Microsoft\\Windows\\Fonts")); }
        } else { for d in ["/usr/share/fonts/truetype/dejavu", "/usr/share/fonts/truetype/cascadia-code", "/usr/share/fonts/truetype/inter", "/usr/share/fonts/TTF", "/usr/share/fonts/dejavu"] { dirs.push(d.into()); } }
        Fonts { faces: vec![], by_key: HashMap::new(), dirs, ctx: ScaleContext::with_max_entries(4), fallback: HashMap::new() }
    }
    fn face(&mut self, name: &str, bold: bool) -> Option<usize> {
        if let Some(f) = self.by_key.get(&(name.to_string(), bold)) { return *f; }
        let mut found = None;
        if let Some((_, normal, strong)) = FILES.iter().find(|f| f.0 == name) {
            'all: for d in &self.dirs { for n in if bold { *strong } else { *normal } {
                let Ok(file) = std::fs::File::open(d.join(n)) else { continue };
                let Ok(data) = (unsafe { memmap2::Mmap::map(&file) }) else { continue };
                let Some(font) = FontRef::from_index(&data, 0) else { continue };
                let variable = font.variations().any(|v| v.tag() == tag_from_bytes(b"wght"));
                let same = bold && normal.first() == strong.first() && !variable && !matches!(name, "impact" | "seguibl.ttf" | "arial black" | "segoe ui black" | "arial narrow bold" | "haettenschweiler");
                self.faces.push(Face { data, index: 0, synth_bold: same, weight: variable.then_some(if bold { 700.0 } else { 400.0 }) });
                found = Some(self.faces.len() - 1); break 'all;
            } }
        }
        self.by_key.insert((name.to_string(), bold), found); found
    }
    /// Liest eine CSS-Angabe wie `bold 14px "Cascadia Mono", monospace`.
    pub fn parse(&mut self, css: &str) -> Font {
        let (mut size, mut bold, mut rest) = (10.0, false, "");
        for (i, part) in css.match_indices("px") {
            let start = css[..i].rfind(|c: char| !(c.is_ascii_digit() || c == '.')).map_or(0, |p| p + 1);
            if let Ok(v) = css[start..i].parse::<f32>() {
                size = v; rest = &css[i + part.len()..];
                bold = css[..start].split_whitespace().any(|w| w == "bold" || w == "bolder" || w.parse::<f32>().is_ok_and(|n| n >= 600.0));
                break;
            }
        }
        if let Some(r) = rest.strip_prefix('/') { rest = r.trim_start_matches(|c: char| !c.is_whitespace()); }
        let mut faces = vec![];
        for name in rest.split(',').map(|n| n.trim().trim_matches(['"', '\'']).to_lowercase()) {
            let list: Vec<String> = GENERIC.iter().find(|g| g.0 == name).map_or(vec![name.clone()], |g| g.1.iter().map(|s| s.to_string()).collect());
            for n in list { if let Some(f) = self.face(&n, bold) { if !faces.contains(&f) { faces.push(f); } } }
        }
        if faces.is_empty() { for n in LAST { if let Some(f) = self.face(n, bold) { faces.push(f); break; } } }
        Font { size, faces, bold }
    }
    /// Schrift, die das Zeichen kennt: erst die gewünschten, dann die des Systems
    fn pick(&mut self, f: &Font, c: char) -> Option<(usize, u16)> {
        for &i in &f.faces { let g = self.faces[i].font().charmap().map(c); if g != 0 { return Some((i, g)); } }
        if let Some(q) = self.fallback.get(&(c, f.bold)) { return q.map(|i| (i, self.faces[i].font().charmap().map(c))); }
        let mut hit = None;
        for n in LAST { if let Some(i) = self.face(n, f.bold) { if self.faces[i].font().charmap().map(c) != 0 { hit = Some(i); break; } } }
        self.fallback.insert((c, f.bold), hit);
        hit.map(|i| (i, self.faces[i].font().charmap().map(c))).or_else(|| f.faces.first().map(|&i| (i, 0)))
    }
    /// true, wenn irgendeine Schriftdatei das Zeichen kennt (ohne .notdef-Fallback)
    pub fn knows(&mut self, f: &Font, c: char) -> bool {
        for &i in &f.faces { if self.faces[i].font().charmap().map(c) != 0 { return true; } }
        for n in LAST { if let Some(i) = self.face(n, f.bold) { if self.faces[i].font().charmap().map(c) != 0 { return true; } } }
        false
    }
    fn coords(face: &Face) -> Vec<i16> { match face.weight { Some(w) => face.font().variations().map(|v| v.normalize(if v.tag() == tag_from_bytes(b"wght") { w } else { v.default_value() })).collect(), None => vec![] } }

    /// Geviert über und unter der Grundlinie, so wie Chrome es für textBaseline rechnet
    fn em(&self, f: &Font) -> (f32, f32) {
        let Some(&i) = f.faces.first() else { return (f.size * 0.8, f.size * 0.2) };
        let font = self.faces[i].font(); let m = font.metrics(&[]);
        let os2 = font.table(tag_from_bytes(b"OS/2")).and_then(|t| Some((i16::from_be_bytes([*t.get(68)?, *t.get(69)?]) as f32, -(i16::from_be_bytes([*t.get(70)?, *t.get(71)?]) as f32))));
        let (a, d) = match os2 { Some((a, d)) if a + d > 0.0 => (a, d), _ => (m.ascent, m.descent.abs()) };
        (f.size * a / (a + d), f.size * d / (a + d))
    }
    fn layout(&mut self, f: &Font, text: &str) -> (Vec<(usize, u16, f32)>, f32) {
        let (mut out, mut x) = (vec![], 0.0);
        for c in text.chars() {
            if matches!(c as u32, 0xFE00..=0xFE0F | 0x200D) { continue; }
            let c = if c.is_whitespace() { ' ' } else { c };
            if let Some((i, g)) = self.pick(f, c) {
                let face = &self.faces[i]; let co = Self::coords(face); out.push((i, g, x));
                x += face.font().glyph_metrics(&co).scale(f.size).advance_width(g);
            }
        }
        (out, x)
    }
    /// Umrisse als Pfad, Ursprung links auf der Grundlinie, y nach unten
    fn outline(&mut self, f: &Font, text: &str) -> (Vec<Command>, f32) {
        let (glyphs, w) = self.layout(f, text); let mut path = vec![]; let mut o = Outline::new();
        for (i, g, x) in glyphs {
            let face = &self.faces[i]; let co = Self::coords(face);
            let mut s = self.ctx.builder(face.font()).size(f.size).normalized_coords(co.iter().copied()).build();
            o.clear(); if !s.scale_outline_into(g, &mut o) { continue; }
            if face.synth_bold { o.embolden(f.size / 24.0, f.size / 24.0); }
            use swash::zeno::PathData;
            let t = |p: Vector| Vector::new(p.x + x, -p.y);
            for c in o.path().commands() { path.push(match c { Command::MoveTo(p) => Command::MoveTo(t(p)), Command::LineTo(p) => Command::LineTo(t(p)), Command::QuadTo(a, b) => Command::QuadTo(t(a), t(b)), Command::CurveTo(a, b, c) => Command::CurveTo(t(a), t(b), t(c)), Command::Close => Command::Close }); }
        }
        (path, w)
    }
    pub fn measure(&mut self, f: &Font, text: &str, full: bool) -> Metrics {
        let (ea, ed) = self.em(f);
        if !full { let (_, w) = self.layout(f, text); return Metrics { width: w, em_ascent: ea, em_descent: ed, ..Default::default() }; }
        let (p, w) = self.outline(f, text); let (mut l, mut r, mut t, mut b) = (0f32, 0f32, 0f32, 0f32); let mut first = true;
        for c in &p { let mut add = |q: &Vector| { if first { l = q.x; r = q.x; t = q.y; b = q.y; first = false; } else { l = l.min(q.x); r = r.max(q.x); t = t.min(q.y); b = b.max(q.y); } }; match c { Command::MoveTo(p) | Command::LineTo(p) => add(p), Command::QuadTo(_, p) | Command::CurveTo(_, _, p) => add(p), Command::Close => {} } }
        Metrics { width: w, ascent: -t, descent: b, left: -l, right: r, em_ascent: ea, em_descent: ed }
    }
    /// Zeichnet Text als Deckungsmaske. align: 0 links, 1 Mitte, 2 rechts; baseline: 0 Grundlinie, 1 Mitte, 2 oben, 3 unten
    #[allow(clippy::too_many_arguments)]
    pub fn render(&mut self, f: &Font, text: &str, x: f32, y: f32, align: u8, baseline: u8, m: [f32; 6], stroke: Option<f32>) -> Option<Coverage> {
        let (mut p, w) = self.outline(f, text); if p.is_empty() { return None; }
        let (a, d) = self.em(f);
        let (ox, oy) = (x - w * align as f32 * 0.5, y + match baseline { 1 => (a - d) / 2.0, 2 => a, 3 => -d, _ => 0.0 });
        let t = |q: &mut Vector| { let (u, v) = (q.x + ox, q.y + oy); *q = Vector::new(m[0] * u + m[2] * v + m[4], m[1] * u + m[3] * v + m[5]); };
        for c in &mut p { match c { Command::MoveTo(a) | Command::LineTo(a) => t(a), Command::QuadTo(a, b) => { t(a); t(b); } Command::CurveTo(a, b, c) => { t(a); t(b); t(c); } Command::Close => {} } }
        let mut mask = Mask::new(&p[..]);
        if let Some(w) = stroke { mask.style(swash::zeno::Stroke::new(w * (m[0] * m[3] - m[1] * m[2]).abs().sqrt())); }
        let (data, pl) = mask.render();
        if pl.width == 0 || pl.height == 0 { return None; }
        Some(Coverage { x: pl.left, y: pl.top, w: pl.width, h: pl.height, data })
    }
}
