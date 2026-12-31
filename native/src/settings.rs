//! Einstellungen: dieselbe Datei wie in der .NET-App. Was dieses Programm nicht kennt, bleibt unverändert stehen.
use serde_json::{Map, Value, json};
use std::path::PathBuf;

pub struct Settings { v: Map<String, Value>, file: PathBuf, pub first: bool }

pub fn default_hotkeys() -> Value { json!({ "next": "Ctrl+Alt+Right", "prev": "Ctrl+Alt+Left", "pause": "Ctrl+Alt+P", "gallery": "Ctrl+Alt+G", "lockscreen": "", "pomodoro": "Ctrl+Alt+T" }) }
fn defaults() -> Value { json!({
    "defaultWallpaper": "builtin/kirschbluete", "monitorWallpapers": {}, "paused": false, "pauseOnFullscreen": true, "pauseWhenCovered": true, "pauseOnBattery": true,
    "language": "auto", "theme": "system", "checkUpdates": true, "skippedVersion": null, "performance": "ausgewogen", "nativeEngine": "auto",
    "playlist": { "enabled": false, "items": [], "interval": 30, "shuffle": false, "perMonitor": false, "position": 0 }, "hotkeysEnabled": true, "hotkeys": default_hotkeys(),
    "lockScreenAuto": false, "colorTheme": "", "pet": "", "depth": 0, "weatherAll": false, "weatherAuto": false, "weatherCity": "", "focus": null, "focusWork": 25, "focusRest": 5, "span": false, "saverWallpaper": "", "userNetwork": false,
    "dayNight": { "enabled": false, "day": "builtin/bergsee", "night": "builtin/polarlicht", "bySun": false, "dayStart": "07:00", "nightStart": "19:00" }, "locationLat": null, "locationLon": null, "embedMode": "Auto", "debugLog": false, "values": {} }) }

impl Settings {
    pub fn load(file: PathBuf) -> Settings {
        let Value::Object(mut v) = defaults() else { unreachable!() };
        let read = std::fs::read_to_string(&file); let first = read.is_err();
        if let Some(Value::Object(d)) = read.ok().and_then(|t| serde_json::from_str(t.trim_start_matches('\u{feff}')).ok()) {
            // vor dem ersten Lauf dieser Fassung eine Kopie aufheben
            let copy = file.with_file_name("settings.vor-rust.json"); if !copy.exists() { let _ = std::fs::copy(&file, copy); }
            for (k, x) in d { match (v.get_mut(&k), x) { (Some(Value::Object(a)), Value::Object(b)) => a.extend(b), (Some(a), b) if a.is_null() || b.is_null() || std::mem::discriminant(a) == std::mem::discriminant(&b) => *a = b, (Some(_), _) => {} (None, b) => { v.insert(k, b); } } }
        }
        Settings { v, file, first }
    }
    pub fn save(&self) {
        if let Some(d) = self.file.parent() { let _ = std::fs::create_dir_all(d); } let tmp = self.file.with_extension("json.tmp");
        if std::fs::write(&tmp, serde_json::to_string_pretty(&self.v).unwrap_or_default()).is_ok() { let _ = std::fs::rename(&tmp, &self.file); }
    }
    pub fn all(&self) -> &Map<String, Value> { &self.v }
    pub fn get(&self, k: &str) -> &Value { self.v.get(k).unwrap_or(&Value::Null) }
    pub fn set(&mut self, k: &str, v: impl Into<Value>) { self.v.insert(k.into(), v.into()); }
    pub fn b(&self, k: &str) -> bool { self.get(k).as_bool().unwrap_or(false) }
    pub fn s(&self, k: &str) -> &str { self.get(k).as_str().unwrap_or("") }
    pub fn n(&self, k: &str) -> f64 { self.get(k).as_f64().unwrap_or(0.0) }
    /// Gruppe wie `playlist` oder `dayNight`
    pub fn group(&mut self, k: &str) -> &mut Map<String, Value> { if !self.get(k).is_object() { self.v.insert(k.into(), json!({})); } self.v[k].as_object_mut().unwrap() }
    pub fn values(&self, id: &str) -> Map<String, Value> { self.get("values")[id].as_object().cloned().unwrap_or_default() }
    pub fn all_values(&self) -> impl Iterator<Item = &Value> { self.get("values").as_object().into_iter().flat_map(|m| m.values()) }
    /// Wallpaper eines Monitors; leer eingetragen heißt: dort keins
    pub fn wallpaper(&self, monitor: &str) -> Option<String> { let id = match self.get("monitorWallpapers").get(monitor) { Some(v) => v.as_str(), None => self.get("defaultWallpaper").as_str() }; id.filter(|s| !s.is_empty()).map(Into::into) }
    pub fn fps(&self) -> u32 { match self.s("performance") { "sparsam" => 15, "fluessig" => 30, "maximal" => 60, _ => 24 } }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test] fn unbekanntes_bleibt_stehen() {
        let d = std::env::temp_dir().join(format!("al-{}", std::process::id())); std::fs::create_dir_all(&d).unwrap(); let f = d.join("settings.json");
        std::fs::write(&f, r#"{"paused":true,"neu":{"x":1},"playlist":{"interval":5,"extra":2},"performance":3,"defaultWallpaper":null,"monitorWallpapers":{"A":"","B":"builtin/x"}}"#).unwrap();
        let s = Settings::load(f.clone()); assert!(s.b("paused") && !s.first); assert_eq!(s.s("performance"), "ausgewogen"); assert_eq!(s.get("playlist")["interval"], 5); assert_eq!(s.get("playlist")["shuffle"], false); assert_eq!((s.wallpaper("A"), s.wallpaper("B").as_deref(), s.wallpaper("C")), (None, Some("builtin/x"), None));
        s.save(); let v: Value = serde_json::from_str(&std::fs::read_to_string(&f).unwrap()).unwrap(); assert_eq!(v["neu"]["x"], 1); assert_eq!(v["playlist"]["extra"], 2); std::fs::remove_dir_all(d).unwrap();
    }
    #[test] fn nativ_standard() {
        let d = std::env::temp_dir().join(format!("aln-{}", std::process::id())); std::fs::create_dir_all(&d).unwrap(); let f = d.join("settings.json");
        let s = Settings::load(f.clone()); assert_eq!(s.s("nativeEngine"), "auto"); assert!(s.first); std::fs::remove_dir_all(d).unwrap();
    }
}
