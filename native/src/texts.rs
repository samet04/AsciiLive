//! Texte der App in allen Sprachen, dieselben wie in den anderen Fassungen.
use serde_json::Value;
use std::sync::{OnceLock, RwLock};
static ALL: OnceLock<Value> = OnceLock::new();
static LANG: RwLock<String> = RwLock::new(String::new());
fn all() -> &'static Value { ALL.get_or_init(|| serde_json::from_str(include_str!("../../linux/src/texts.json")).unwrap()) }
pub fn set(want: &str, system: &str) { let c = if want == "auto" || want.is_empty() { system.get(..2).unwrap_or("en").to_lowercase() } else { want.into() }; *LANG.write().unwrap() = if all().get(&c).is_some() { c } else { "en".into() }; }
pub fn lang() -> String { LANG.read().unwrap().clone() }
/// Nur in dieser Fassung nötig: Deutsch, sonst Englisch
const MORE: &[(&str, &str, &str)] = &[
    ("videos", "Videos", "Videos"),
    ("videoRust", "Video (Rust)", "Video (Rust)"),
    ("videoSaved", "Video gespeichert. Lege „Video (Rust)“ auf einen Monitor.", "Video saved. Place \"Video (Rust)\" on a monitor."),
    ("videoDesc", "Video als ASCII im nativen Motor.", "Video as ASCII in the native engine."),
    ("bridgeReady", "Spotify-Verbindung eingerichtet. Spotify neu starten — danach erscheint die Warteschlange im BeoSound.", "Spotify bridge ready. Restart Spotify — the queue will then appear in BeoSound."),
    ("bridgeInstall", "Spicetify wird installiert. Danach Spotify neu starten und die Warteschlange-Option erneut bestätigen.", "Installing Spicetify. Then restart Spotify and confirm the queue option again."),
    ("setLockScreen", "Als Sperrbildschirm festlegen", "Set as lock screen"), ("lockDone", "Sperrbildschirm aktualisiert.", "Lock screen updated."), ("lockNoWallpaper", "Es läuft gerade kein Wallpaper.", "No wallpaper is running."), ("lockFailed", "Sperrbildschirm konnte nicht gesetzt werden: ", "Could not set the lock screen: "),
    ("noDesktop", "Der Desktop wurde nicht gefunden. ascii live versucht es weiter.", "The desktop was not found. ascii live keeps trying."), ("webview2Missing", "Für die Galerie fehlt die Microsoft Edge WebView2 Runtime. Download-Seite öffnen?", "The gallery needs the Microsoft Edge WebView2 Runtime. Open the download page?"),
    ("notYet", "Das gibt es in der Rust-Testversion noch nicht.", "Not available in the Rust preview yet."), ("noGraphics", "Die Grafik konnte nicht gestartet werden: ", "Could not start the graphics: "),
];
static OWN: OnceLock<Value> = OnceLock::new();
/// Texte dieser Fassung in allen Sprachen (texts.json: eine Liste je Text)
fn own(k: &str, l: &str) -> Option<String> { let v = OWN.get_or_init(|| serde_json::from_str(include_str!("../texts.json")).unwrap()); let i = v["_"].as_array()?.iter().position(|x| x == l)?; v[k][i].as_str().map(Into::into) }
pub fn t(k: &str) -> String { let l = lang(); if let Some(s) = own(k, &l) { return s; } if let Some(m) = MORE.iter().find(|m| m.0 == k) { return if l == "de" { m.1 } else { m.2 }.into(); } all()[&l][k].as_str().or(all()["en"][k].as_str()).unwrap_or(k).to_string() }
pub fn t1(k: &str, a: &str) -> String { t(k).replace("{0}", a) }
