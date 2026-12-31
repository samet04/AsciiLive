//! Wallpaper finden: Jeder Ordner mit einer wallpaper.json ist eins, Ordner mit _ am Anfang nicht.
use serde_json::{Map, Value};
use std::path::{Path, PathBuf};

pub struct Dirs { pub builtin: PathBuf, pub ui: PathBuf, pub user: PathBuf, pub community: PathBuf, pub data: PathBuf, pub cache: PathBuf }
#[derive(Clone)]
pub struct Wallpaper { pub id: String, pub source: &'static str, pub folder: PathBuf, pub manifest: Value, pub url: String }

/// Kommentare und Kommas am Ende sind in den Manifesten erlaubt.
pub fn parse(t: &str) -> Option<Value> {
    let t = t.trim_start_matches('\u{feff}'); if let Ok(v) = serde_json::from_str(t) { return Some(v); }
    let (c, mut o, mut i): (Vec<char>, String, usize) = (t.chars().collect(), String::new(), 0);
    while i < c.len() { match c[i] {
        '"' => { let s = i; i += 1; while i < c.len() && c[i] != '"' { if c[i] == '\\' { i += 1; } i += 1; } i = (i + 1).min(c.len()); o.extend(&c[s..i]); }
        '/' if c.get(i + 1) == Some(&'/') => { while i < c.len() && c[i] != '\n' { i += 1; } }
        '/' if c.get(i + 1) == Some(&'*') => { i += 2; while i + 1 < c.len() && !(c[i] == '*' && c[i + 1] == '/') { i += 1; } i += 2; }
        ']' | '}' => { let n = o.trim_end().len(); if o[..n].ends_with(',') { o.truncate(n - 1); } o.push(c[i]); i += 1; }
        x => { o.push(x); i += 1; } } }
    serde_json::from_str(&o).ok()
}
pub fn encode(s: &str) -> String { s.bytes().map(|b| if b.is_ascii_alphanumeric() || b"-_.!~*'()".contains(&b) { (b as char).to_string() } else { format!("%{b:02X}") }).collect() }

impl Wallpaper {
    pub fn name(&self, lang: &str) -> String { let m = &self.manifest; let own = m["name"].as_str().unwrap_or_else(|| self.folder.file_name().and_then(|n| n.to_str()).unwrap_or("")); if lang == "de" { return own.into(); } m["i18n"][lang]["name"].as_str().or(m["i18n"]["en"]["name"].as_str()).filter(|s| !s.is_empty()).unwrap_or(own).into() }
    pub fn flag(&self, k: &str) -> bool { self.manifest[k].as_bool().unwrap_or(false) }
    /// Steckt eine Kachel (z. B. "audioTile") im Layout von „Mein Desktop“? Ein boolesches
    /// `true` im Manifest abonniert den Feed auch ohne Layout (Szenen wie BeoSound).
    pub fn tile(&self, k: &str, v: &Map<String, Value>) -> bool { if self.manifest[k] == true { return true; } let (Some(t), Some(l)) = (self.manifest[k].as_str(), v.get("layout").and_then(|l| l.as_str())) else { return false }; !t.is_empty() && l.contains(&format!("\"type\":\"{t}\"")) }
    /// Läuft es im eigenen Motor? Eingebaute immer, dazu importierte Fotos, deren Skript noch das von uns erzeugte ist. Alles andere bleibt in der Sandbox von WebView2.
    pub fn native(&self) -> bool {
        if self.source == "builtin" { return true; } if self.source != "user" { return false; }
        let js = std::fs::read_to_string(self.folder.join("main.js")).unwrap_or_default(); let code: String = js.lines().filter(|l| !l.trim_start().starts_with("//")).collect();
        code.trim() == "AsciiPhoto({ image: \"photo.jpg\", effects: [] });" && std::fs::read_to_string(self.folder.join("index.html")).is_ok_and(|h| h.matches("<script").count() == 3 && h.contains("../_shared/photo.js"))
    }
}
pub fn wants_location(v: &Value) -> bool { v["autoPlace"].as_bool() == Some(true) || v["layout"].as_str().is_some_and(|l| l.contains("\"autoPlace\":true")) }
pub fn wants_weather(v: &Value) -> bool { v["layer"].as_str() == Some("live") }

pub fn scan(d: &Dirs) -> Vec<Wallpaper> {
    let _ = prepare(d); let mut out = vec![];
    for (source, root) in [("builtin", &d.builtin), ("user", &d.user), ("community", &d.community)] {
        let mut names: Vec<PathBuf> = std::fs::read_dir(root).into_iter().flatten().flatten().map(|e| e.path()).filter(|p| p.is_dir()).collect(); names.sort();
        for folder in names { let Some(n) = folder.file_name().and_then(|n| n.to_str()).map(String::from) else { continue }; if n.starts_with(['_', '.']) { continue; }
            let Some(manifest) = std::fs::read_to_string(folder.join("wallpaper.json")).ok().and_then(|t| parse(&t)) else { continue }; if !manifest.is_object() || manifest["hidden"] == Value::Bool(true) { continue; }
            let url = format!("https://{source}.asciilive.example/{}/{}", encode(&n), manifest["entry"].as_str().unwrap_or("index.html")); out.push(Wallpaper { id: format!("{source}/{n}"), source, folder, manifest, url }); }
    }
    out
}
/// Eigener Ordner samt Kopie der Engine, damit eigene Wallpaper genauso "../_shared/ascii.js" einbinden können
fn prepare(d: &Dirs) -> std::io::Result<()> {
    let to = d.user.join("_shared"); std::fs::create_dir_all(&to)?;
    for e in std::fs::read_dir(d.builtin.join("_shared"))?.flatten() { if e.path().is_file() { let _ = std::fs::copy(e.path(), to.join(e.file_name())); } } Ok(())
}
/// Pfad unter `root`, falls er wirklich darin liegt
pub fn inside(root: &Path, rel: &str) -> Option<PathBuf> { if rel.contains(['\0', ':']) { return None; } let p = Path::new(rel); if p.components().any(|c| !matches!(c, std::path::Component::Normal(_))) { return None; } let f = root.join(p).canonicalize().ok()?; f.starts_with(root.canonicalize().ok()?).then_some(f) }

#[cfg(test)]
mod tests {
    use super::*;
    #[test] fn nachsichtige_manifeste() { let v = parse("{ // Kommentar\n \"a\": \"x // y\", /* z */ \"b\": [1, 2,], }").unwrap(); assert_eq!(v["a"], "x // y"); assert_eq!(v["b"][1], 2); }
    #[test] fn nur_der_eigene_ordner() { let r = Path::new("../wallpapers"); assert!(inside(r, "matrix/main.js").is_some()); for p in ["../LICENSE", "/etc/passwd", "matrix/../../LICENSE", "C:/x", "matrix/fehlt.js"] { assert!(inside(r, p).is_none(), "{p}"); } }
    #[test] fn adressen() { assert_eq!(encode("a b/ü{\"}"), "a%20b%2F%C3%BC%7B%22%7D"); }
}
