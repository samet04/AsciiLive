using System.Globalization;

namespace AsciiLive.Settings;

/// <summary>
/// Texte der Windows-App (Tray-Menü, Dialoge, Meldungen) in allen unterstützten Sprachen.
/// Die Texte der Galerie stehen in ui/i18n.js, die der Wallpaper in deren wallpaper.json.
/// </summary>
public static class Loc
{
    public static readonly string[] Supported = { "de", "en", "tr", "es", "fr", "it", "pt", "nl", "pl", "ru", "ja", "ko", "zh" };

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
        ["errorLog"] = new[] { "Details stehen in %APPDATA%\\AsciiLive\\logs", "Details are in %APPDATA%\\AsciiLive\\logs", "Ayrıntılar: %APPDATA%\\AsciiLive\\logs", "Detalles en %APPDATA%\\AsciiLive\\logs", "Détails dans %APPDATA%\\AsciiLive\\logs" },
        ["pickPhotos"] = new[] { "Fotos für AsciiLive auswählen", "Choose photos for AsciiLive", "AsciiLive için fotoğraf seç", "Elegir fotos para AsciiLive", "Choisir des photos pour AsciiLive" },
        ["pickVideos"] = new[] { "Videos für AsciiLive auswählen", "Choose videos for AsciiLive", "AsciiLive için video seç", "Elegir vídeos para AsciiLive", "Choisir des vidéos pour AsciiLive" },
        ["videos"] = new[] { "Videos und GIFs", "Videos and GIFs", "Videolar ve GIF'ler", "Vídeos y GIF", "Vidéos et GIF" },
        ["videoUnsupported"] = new[] { "Dieses Videoformat wird nicht unterstützt. Am besten funktioniert MP4.", "This video format is not supported. MP4 works best.", "Bu video biçimi desteklenmiyor. En iyisi MP4.", "Este formato de vídeo no es compatible. Lo mejor es MP4.", "Ce format vidéo n'est pas pris en charge. MP4 fonctionne le mieux." },
        ["importErrorsAny"] = new[] { "Einige Dateien konnten nicht importiert werden:", "Some files could not be imported:", "Bazı dosyalar içe aktarılamadı:", "Algunos archivos no se pudieron importar:", "Certains fichiers n'ont pas pu être importés :" },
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
        ["updateNow"] = new[] { "Jetzt aktualisieren", "Update now", "Şimdi güncelle", "Actualizar ahora", "Mettre à jour" },
        ["updateLater"] = new[] { "Später", "Later", "Sonra", "Más tarde", "Plus tard" },
        ["updateSkip"] = new[] { "Diese Version überspringen", "Skip this version", "Bu sürümü atla", "Omitir esta versión", "Ignorer cette version" },
        ["upToDate"] = new[] { "Du nutzt die neueste Version ({0}).", "You're using the latest version ({0}).", "En yeni sürümü kullanıyorsun ({0}).", "Tienes la versión más reciente ({0}).", "Vous utilisez la dernière version ({0})." },
        ["updateFailed"] = new[] { "Konnte nicht nach Updates suchen. Bitte Internetverbindung prüfen.", "Could not check for updates. Please check your internet connection.", "Güncellemeler denetlenemedi. Lütfen internet bağlantını kontrol et.", "No se pudo buscar actualizaciones. Comprueba tu conexión a internet.", "Impossible de rechercher des mises à jour. Vérifiez votre connexion Internet." },
        ["supportFile"] = new[] { "Support-Datei erstellen", "Create support file", "Destek dosyası oluştur", "Crear archivo de soporte", "Créer un fichier d'assistance" },
        ["supportDone"] = new[] { "Die Support-Datei liegt auf dem Desktop.", "The support file is on your desktop.", "Destek dosyası masaüstünde.", "El archivo de soporte está en el escritorio.", "Le fichier d'assistance est sur le bureau." },
        ["focusStart"] = new[] { "Fokus-Modus starten", "Start focus mode", "Odak modunu başlat", "Iniciar modo de concentración", "Démarrer le mode concentration" },
        ["focusStop"] = new[] { "Fokus-Modus beenden", "End focus mode", "Odak modunu bitir", "Terminar modo de concentración", "Arrêter le mode concentration" },
        ["pomodoroStart"] = new[] { "Pomodoro starten", "Start Pomodoro", "Pomodoro başlat", "Iniciar Pomodoro", "Démarrer le Pomodoro" },
        ["pomodoroPause"] = new[] { "Pomodoro anhalten", "Pause Pomodoro", "Pomodoro duraklat", "Pausar Pomodoro", "Suspendre le Pomodoro" },
        ["pomodoroReset"] = new[] { "Pomodoro zurücksetzen", "Reset Pomodoro", "Pomodoro sıfırla", "Restablecer Pomodoro", "Réinitialiser le Pomodoro" },
        ["pomodoroFocus"] = new[] { "Pause vorbei – weiter geht's.", "Break is over – back to focus.", "Mola bitti – odaklanma zamanı.", "Se acabó el descanso: a concentrarse.", "Pause terminée – on se reconcentre." },
        ["pomodoroShort"] = new[] { "Runde geschafft – kurze Pause.", "Round done – take a short break.", "Tur tamam – kısa bir mola ver.", "Ronda terminada: descanso corto.", "Tour terminé – petite pause." },
        ["pomodoroLong"] = new[] { "Alle Runden geschafft – lange Pause.", "All rounds done – take a long break.", "Tüm turlar tamam – uzun mola.", "Todas las rondas listas: descanso largo.", "Tous les tours terminés – longue pause." },
        ["pomodoroNoTile"] = new[] { "Füge zuerst die Pomodoro-Kachel in „Mein Desktop“ hinzu.", "Add the Pomodoro tile to “My desktop” first.", "Önce “Masaüstüm”e Pomodoro kutucuğunu ekle.", "Añade primero el mosaico Pomodoro en «Mi escritorio».", "Ajoutez d'abord la tuile Pomodoro dans « Mon bureau »." },
        ["locationDenied"] = new[] { "Windows gibt den Standort nicht frei. Einschalten unter Einstellungen → Datenschutz → Position.", "Windows isn't sharing the location. Turn it on in Settings → Privacy → Location.", "Windows konumu paylaşmıyor. Ayarlar → Gizlilik → Konum'dan aç.", "Windows no comparte la ubicación. Actívala en Configuración → Privacidad → Ubicación.", "Windows ne partage pas la position. Activez-la dans Paramètres → Confidentialité → Localisation." },
        ["locationFailed"] = new[] { "Standort konnte nicht ermittelt werden.", "Could not determine the location.", "Konum belirlenemedi.", "No se pudo determinar la ubicación.", "Impossible de déterminer la position." },
        ["exportTitle"] = new[] { "Layout speichern", "Save layout", "Düzeni kaydet", "Guardar diseño", "Enregistrer la disposition" },
        ["layoutFiles"] = new[] { "AsciiLive-Layout", "AsciiLive layout", "AsciiLive düzeni", "Diseño de AsciiLive", "Disposition AsciiLive" },
        ["exported"] = new[] { "Layout gespeichert – ohne Notizen und Wetter-Ort.", "Layout saved – without notes and weather location.", "Düzen kaydedildi – notlar ve hava durumu konumu olmadan.", "Diseño guardado, sin notas ni lugar del tiempo.", "Disposition enregistrée – sans notes ni lieu météo." },
        ["exportFailed"] = new[] { "Speichern fehlgeschlagen: ", "Saving failed: ", "Kaydedilemedi: ", "Error al guardar: ", "Échec de l'enregistrement : " },
        ["spanMonitors"] = new[] { "Ein Bild über alle Monitore", "One image across all monitors", "Tüm monitörlerde tek görüntü", "Una imagen en todos los monitores", "Une image sur tous les écrans" },
        ["saverFailed"] = new[] { "Bildschirmschoner konnte nicht eingerichtet werden: ", "Could not set up the screen saver: ", "Ekran koruyucu ayarlanamadı: ", "No se pudo configurar el salvapantallas: ", "Impossible de configurer l'écran de veille : " },
        ["communityDone"] = new[] { "Wallpaper geladen.", "Wallpaper downloaded.", "Duvar kâğıdı indirildi.", "Fondo descargado.", "Fond d'écran téléchargé." },
        ["communityFailed"] = new[] { "Das Wallpaper konnte nicht geladen werden.", "The wallpaper could not be downloaded.", "Duvar kâğıdı indirilemedi.", "No se pudo descargar el fondo.", "Impossible de télécharger le fond d'écran." },
        ["clipTitle"] = new[] { "Clip speichern", "Save clip", "Klibi kaydet", "Guardar clip", "Enregistrer le clip" },
        ["autostartFailed"] = new[] { "Autostart konnte nicht gesetzt werden: ", "Could not set autostart: ", "Otomatik başlatma ayarlanamadı: ", "No se pudo configurar el inicio automático: ", "Impossible de définir le démarrage automatique : " },
    };

    public static string Get(string key, params object[] args)
    {
        int i = Array.IndexOf(Supported, Lang);
        // die ersten fünf stehen in dieser Datei, alle weiteren in LocMore.cs
        string s;
        if (LocMore.T.TryGetValue(Lang, out var more) && more.TryGetValue(key, out var m)) s = m;
        else s = T.TryGetValue(key, out var arr) ? arr[i is >= 0 and < 5 ? i : 1] : key;
        return args.Length > 0 ? string.Format(s, args) : s;
    }
}
