using System.Globalization;

namespace AsciiLive.Settings;

/// <summary>
/// Texte der Windows-App (Tray-Menü, Dialoge, Meldungen) in allen unterstützten Sprachen.
/// Die Texte der Galerie stehen in ui/i18n.js, die der Wallpaper in deren wallpaper.json.
/// </summary>
public static class Loc
{
    public static readonly string[] Supported = { "de", "en", "tr", "es", "fr" };

    /// <summary>Aktuelle Sprache (zweistelliger Code).</summary>
    public static string Lang { get; private set; } = "de";

    /// <summary>"auto" = Sprache von Windows, sonst fester Code. Nicht unterstützte Sprachen → Englisch.</summary>
    public static void Set(string? setting)
    {
        var code = string.IsNullOrEmpty(setting) || setting == "auto"
            ? CultureInfo.CurrentUICulture.TwoLetterISOLanguageName
            : setting;
        Lang = Supported.Contains(code) ? code : "en";
    }

    // key → de, en, tr, es, fr
    private static readonly Dictionary<string, string[]> T = new()
    {
        ["openGallery"] = new[] { "Galerie öffnen", "Open gallery", "Galeriyi aç", "Abrir galería", "Ouvrir la galerie" },
        ["pause"] = new[] { "Pausieren", "Pause", "Duraklat", "Pausar", "Pause" },
        ["resume"] = new[] { "Fortsetzen", "Resume", "Devam et", "Reanudar", "Reprendre" },
        ["wallpaper"] = new[] { "Wallpaper", "Wallpaper", "Duvar kâğıdı", "Fondo", "Fond d'écran" },
        ["allMonitors"] = new[] { "Alle Monitore", "All monitors", "Tüm monitörler", "Todos los monitores", "Tous les écrans" },
        ["monitor"] = new[] { "Monitor {0}", "Monitor {0}", "Monitör {0}", "Monitor {0}", "Écran {0}" },
        ["primary"] = new[] { "Haupt", "primary", "ana", "principal", "principal" },
        ["off"] = new[] { "Aus (normales Hintergrundbild)", "Off (normal wallpaper)", "Kapalı (normal duvar kâğıdı)", "Apagado (fondo normal)", "Éteint (fond normal)" },
        ["reembed"] = new[] { "Neu einbetten", "Re-embed", "Yeniden yerleştir", "Volver a integrar", "Réintégrer" },
        ["exit"] = new[] { "Beenden", "Exit", "Çıkış", "Salir", "Quitter" },
        ["paused"] = new[] { "pausiert", "paused", "duraklatıldı", "en pausa", "en pause" },
        ["noDesktop"] = new[] { "Der Desktop wurde nicht gefunden. AsciiLive versucht es gleich erneut.", "The desktop could not be found. AsciiLive will try again shortly.", "Masaüstü bulunamadı. AsciiLive birazdan tekrar deneyecek.", "No se encontró el escritorio. AsciiLive lo intentará de nuevo.", "Le bureau est introuvable. AsciiLive va réessayer." },
        ["nextWallpaper"] = new[] { "Nächstes Wallpaper", "Next wallpaper", "Sonraki duvar kâğıdı", "Siguiente fondo", "Fond suivant" },
        ["playlist"] = new[] { "Playlist", "Playlist", "Çalma listesi", "Lista", "Playlist" },
        ["setLockScreen"] = new[] { "Als Sperrbildschirm setzen", "Set as lock screen", "Kilit ekranı yap", "Usar como pantalla de bloqueo", "Définir comme écran de verrouillage" },
        ["lockDone"] = new[] { "Sperrbildschirm aktualisiert.", "Lock screen updated.", "Kilit ekranı güncellendi.", "Pantalla de bloqueo actualizada.", "Écran de verrouillage mis à jour." },
        ["lockFailed"] = new[] { "Sperrbildschirm konnte nicht gesetzt werden: ", "Could not set the lock screen: ", "Kilit ekranı ayarlanamadı: ", "No se pudo establecer la pantalla de bloqueo: ", "Impossible de définir l'écran de verrouillage : " },
        ["lockNoWallpaper"] = new[] { "Es läuft gerade kein Wallpaper.", "No wallpaper is running right now.", "Şu anda çalışan bir duvar kâğıdı yok.", "No hay ningún fondo activo.", "Aucun fond d'écran n'est actif." },
        ["testWindow"] = new[] { "AsciiLive – Testfenster", "AsciiLive – test window", "AsciiLive – test penceresi", "AsciiLive – ventana de prueba", "AsciiLive – fenêtre de test" },
        ["webview2Missing"] = new[] {
            "Für AsciiLive wird die Microsoft Edge WebView2 Runtime benötigt.\n\nSie ist auf Windows 11 und aktuellen Windows-10-Systemen normalerweise schon installiert.\nSoll die Download-Seite geöffnet werden?",
            "AsciiLive needs the Microsoft Edge WebView2 Runtime.\n\nIt is usually already installed on Windows 11 and up-to-date Windows 10.\nOpen the download page?",
            "AsciiLive için Microsoft Edge WebView2 Runtime gereklidir.\n\nGenellikle Windows 11 ve güncel Windows 10'da zaten yüklüdür.\nİndirme sayfası açılsın mı?",
            "AsciiLive necesita Microsoft Edge WebView2 Runtime.\n\nSuele estar instalado en Windows 11 y en Windows 10 actualizado.\n¿Abrir la página de descarga?",
            "AsciiLive nécessite Microsoft Edge WebView2 Runtime.\n\nIl est généralement déjà installé sous Windows 11 et Windows 10 à jour.\nOuvrir la page de téléchargement ?" },
        ["error"] = new[] { "Unerwarteter Fehler:", "Unexpected error:", "Beklenmeyen hata:", "Error inesperado:", "Erreur inattendue :" },
        ["errorLog"] = new[] { "Details stehen in %APPDATA%\\AsciiLive\\error.log", "Details are in %APPDATA%\\AsciiLive\\error.log", "Ayrıntılar: %APPDATA%\\AsciiLive\\error.log", "Detalles en %APPDATA%\\AsciiLive\\error.log", "Détails dans %APPDATA%\\AsciiLive\\error.log" },
        ["pickPhotos"] = new[] { "Fotos für AsciiLive auswählen", "Choose photos for AsciiLive", "AsciiLive için fotoğraf seç", "Elegir fotos para AsciiLive", "Choisir des photos pour AsciiLive" },
        ["images"] = new[] { "Bilder", "Images", "Görüntüler", "Imágenes", "Images" },
        ["allFiles"] = new[] { "Alle Dateien", "All files", "Tüm dosyalar", "Todos los archivos", "Tous les fichiers" },
        ["importErrors"] = new[] { "Einige Bilder konnten nicht importiert werden:", "Some images could not be imported:", "Bazı görüntüler içe aktarılamadı:", "Algunas imágenes no se pudieron importar:", "Certaines images n'ont pas pu être importées :" },
        ["imported1"] = new[] { "Foto importiert.", "Photo imported.", "Fotoğraf içe aktarıldı.", "Foto importada.", "Photo importée." },
        ["importedN"] = new[] { "{0} Fotos importiert.", "{0} photos imported.", "{0} fotoğraf içe aktarıldı.", "{0} fotos importadas.", "{0} photos importées." },
        ["confirmDelete"] = new[] { "„{0}“ in den Papierkorb verschieben?", "Move “{0}” to the Recycle Bin?", "“{0}” Geri Dönüşüm Kutusu'na taşınsın mı?", "¿Mover «{0}» a la papelera?", "Placer « {0} » dans la corbeille ?" },
        ["deleteFailed"] = new[] { "Löschen fehlgeschlagen: ", "Delete failed: ", "Silme başarısız: ", "Error al eliminar: ", "Échec de la suppression : " },
        ["checkUpdates"] = new[] { "Nach Updates suchen", "Check for updates", "Güncellemeleri denetle", "Buscar actualizaciones", "Rechercher des mises à jour" },
        ["updateTitle"] = new[] { "Update verfügbar", "Update available", "Güncelleme mevcut", "Actualización disponible", "Mise à jour disponible" },
        ["updateText"] = new[] { "AsciiLive {0} ist verfügbar – du nutzt Version {1}.", "AsciiLive {0} is available – you are using version {1}.", "AsciiLive {0} çıktı – şu an {1} sürümünü kullanıyorsun.", "AsciiLive {0} ya está disponible; usas la versión {1}.", "AsciiLive {0} est disponible – vous utilisez la version {1}." },
        ["updateNotes"] = new[] { "Neu in dieser Version", "What's new", "Bu sürümdeki yenilikler", "Novedades", "Nouveautés" },
        ["updateDownload"] = new[] { "Herunterladen", "Download", "İndir", "Descargar", "Télécharger" },
        ["updateLater"] = new[] { "Später", "Later", "Sonra", "Más tarde", "Plus tard" },
        ["updateSkip"] = new[] { "Diese Version überspringen", "Skip this version", "Bu sürümü atla", "Omitir esta versión", "Ignorer cette version" },
        ["upToDate"] = new[] { "Du nutzt die neueste Version ({0}).", "You're using the latest version ({0}).", "En yeni sürümü kullanıyorsun ({0}).", "Tienes la versión más reciente ({0}).", "Vous utilisez la dernière version ({0})." },
        ["updateFailed"] = new[] { "Konnte nicht nach Updates suchen. Bitte Internetverbindung prüfen.", "Could not check for updates. Please check your internet connection.", "Güncellemeler denetlenemedi. Lütfen internet bağlantını kontrol et.", "No se pudo buscar actualizaciones. Comprueba tu conexión a internet.", "Impossible de rechercher des mises à jour. Vérifiez votre connexion Internet." },
        ["autostartFailed"] = new[] { "Autostart konnte nicht gesetzt werden: ", "Could not set autostart: ", "Otomatik başlatma ayarlanamadı: ", "No se pudo configurar el inicio automático: ", "Impossible de définir le démarrage automatique : " },
    };

    public static string Get(string key, params object[] args)
    {
        int i = Array.IndexOf(Supported, Lang);
        var s = T.TryGetValue(key, out var arr) ? arr[Math.Max(0, i)] : key;
        return args.Length > 0 ? string.Format(s, args) : s;
    }
}
