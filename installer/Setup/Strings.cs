using System.Collections.Generic;
using System.Globalization;

namespace AsciiLiveSetup
{
    /// <summary>Texte des Installers in den Sprachen der App (Sprache von Windows, sonst Englisch).</summary>
    internal static class S
    {
        public static string Lang = "en";

        public static void Init()
        {
            var c = CultureInfo.CurrentUICulture.TwoLetterISOLanguageName;
            Lang = c == "de" || c == "tr" || c == "es" || c == "fr" ? c : "en";
        }

        // key → de, en, tr, es, fr
        private static readonly Dictionary<string, string[]> T = new Dictionary<string, string[]>
        {
            ["kicker"] = new[] { "SETUP", "SETUP", "KURULUM", "INSTALACIÓN", "INSTALLATION" },
            ["title"] = new[] { "Live-Wallpaper\naus ASCII-Zeichen.", "Live wallpapers\nmade of ASCII.", "ASCII karakterlerinden\ncanlı duvar kâğıtları.", "Fondos animados\nhechos de ASCII.", "Fonds animés\nfaits d'ASCII." },
            ["titleUpdate"] = new[] { "Update auf\nVersion {0}.", "Update to\nversion {0}.", "Sürüm {0}\ngüncellemesi.", "Actualizar a\nla versión {0}.", "Mise à jour\nvers la version {0}." },
            ["sub"] = new[] { "Installation nur für dich – ohne Adminrechte.", "Installs just for you – no admin rights needed.", "Yalnızca senin için kurulur – yönetici izni gerekmez.", "Se instala solo para ti, sin permisos de administrador.", "Installation pour vous seul – sans droits d'administrateur." },
            ["subUpdate"] = new[] { "Deine Einstellungen und Wallpaper bleiben erhalten.", "Your settings and wallpapers stay as they are.", "Ayarların ve duvar kâğıtların korunur.", "Tus ajustes y fondos se conservan.", "Vos paramètres et fonds sont conservés." },
            ["optDesktop"] = new[] { "Verknüpfung auf dem Desktop", "Desktop shortcut", "Masaüstü kısayolu", "Acceso directo en el escritorio", "Raccourci sur le bureau" },
            ["optAutostart"] = new[] { "Mit Windows starten", "Start with Windows", "Windows ile başlat", "Iniciar con Windows", "Lancer avec Windows" },
            ["folder"] = new[] { "Ordner", "Folder", "Klasör", "Carpeta", "Dossier" },
            ["change"] = new[] { "Ändern", "Change", "Değiştir", "Cambiar", "Modifier" },
            ["install"] = new[] { "Installieren", "Install", "Kur", "Instalar", "Installer" },
            ["update"] = new[] { "Aktualisieren", "Update", "Güncelle", "Actualizar", "Mettre à jour" },
            ["cancel"] = new[] { "Abbrechen", "Cancel", "İptal", "Cancelar", "Annuler" },
            ["kickerProgress"] = new[] { "INSTALLATION", "INSTALLING", "KURULUYOR", "INSTALANDO", "INSTALLATION" },
            ["progress"] = new[] { "Wird installiert …", "Installing …", "Kuruluyor …", "Instalando …", "Installation …" },
            ["stopping"] = new[] { "AsciiLive wird beendet …", "Closing AsciiLive …", "AsciiLive kapatılıyor …", "Cerrando AsciiLive …", "Fermeture d'AsciiLive …" },
            ["finishing"] = new[] { "Verknüpfungen werden angelegt …", "Creating shortcuts …", "Kısayollar oluşturuluyor …", "Creando accesos directos …", "Création des raccourcis …" },
            ["kickerDone"] = new[] { "FERTIG", "DONE", "TAMAM", "LISTO", "TERMINÉ" },
            ["done"] = new[] { "Alles bereit.", "All set.", "Her şey hazır.", "Todo listo.", "Tout est prêt." },
            ["doneSub"] = new[] { "AsciiLive läuft im Infobereich unten rechts\nund ist im Startmenü zu finden.", "AsciiLive lives in the system tray\nand in the Start menu.", "AsciiLive sağ alttaki bildirim alanında\nve Başlat menüsünde.", "AsciiLive está en el área de notificación\ny en el menú Inicio.", "AsciiLive se trouve dans la zone de notification\net dans le menu Démarrer." },
            ["launch"] = new[] { "AsciiLive starten", "Launch AsciiLive", "AsciiLive'ı başlat", "Abrir AsciiLive", "Lancer AsciiLive" },
            ["close"] = new[] { "Schließen", "Close", "Kapat", "Cerrar", "Fermer" },
            ["webview"] = new[] { "Microsoft Edge WebView2 Runtime fehlt – herunterladen", "Microsoft Edge WebView2 Runtime is missing – download", "Microsoft Edge WebView2 Runtime eksik – indir", "Falta Microsoft Edge WebView2 Runtime: descargar", "Microsoft Edge WebView2 Runtime manquant – télécharger" },
            ["kickerUninstall"] = new[] { "DEINSTALLATION", "UNINSTALL", "KALDIRMA", "DESINSTALAR", "DÉSINSTALLATION" },
            ["uTitle"] = new[] { "AsciiLive\nentfernen?", "Remove\nAsciiLive?", "AsciiLive\nkaldırılsın mı?", "¿Quitar\nAsciiLive?", "Supprimer\nAsciiLive ?" },
            ["uSub"] = new[] { "Programm, Verknüpfungen und Autostart werden entfernt.", "The app, its shortcuts and autostart will be removed.", "Uygulama, kısayollar ve otomatik başlatma kaldırılır.", "Se quitarán la app, sus accesos directos y el inicio automático.", "L'app, ses raccourcis et le démarrage auto seront supprimés." },
            ["uData"] = new[] { "Auch Einstellungen und eigene Wallpaper löschen", "Also delete settings and custom wallpapers", "Ayarları ve özel duvar kâğıtlarını da sil", "Borrar también ajustes y fondos propios", "Supprimer aussi paramètres et fonds perso" },
            ["remove"] = new[] { "Entfernen", "Remove", "Kaldır", "Quitar", "Supprimer" },
            ["removing"] = new[] { "Wird entfernt …", "Removing …", "Kaldırılıyor …", "Quitando …", "Suppression …" },
            ["removed"] = new[] { "Entfernt.", "Removed.", "Kaldırıldı.", "Eliminado.", "Supprimé." },
            ["removedSub"] = new[] { "Danke fürs Ausprobieren.", "Thanks for trying it out.", "Denediğin için teşekkürler.", "Gracias por probarlo.", "Merci de l'avoir essayé." },
            ["kickerError"] = new[] { "FEHLER", "ERROR", "HATA", "ERROR", "ERREUR" },
            ["error"] = new[] { "Das hat nicht\ngeklappt.", "Something\nwent wrong.", "Bir şeyler\nters gitti.", "Algo\nsalió mal.", "Une erreur\nest survenue." },
            ["retry"] = new[] { "Erneut versuchen", "Try again", "Tekrar dene", "Reintentar", "Réessayer" },
            ["pickFolder"] = new[] { "Ordner für AsciiLive wählen", "Choose a folder for AsciiLive", "AsciiLive için klasör seç", "Elige una carpeta para AsciiLive", "Choisir un dossier pour AsciiLive" },
            ["broken"] = new[] { "Die Installationsdatei ist unvollständig. Bitte lade sie erneut herunter.", "The setup file is incomplete. Please download it again.", "Kurulum dosyası eksik. Lütfen yeniden indir.", "El instalador está incompleto. Descárgalo de nuevo.", "Le fichier d'installation est incomplet. Téléchargez-le à nouveau." },
        };

        public static string Get(string key, params object[] args)
        {
            if (!T.TryGetValue(key, out var arr)) return key;
            int i = System.Array.IndexOf(new[] { "de", "en", "tr", "es", "fr" }, Lang);
            var s = arr[i < 0 ? 1 : i];
            return args.Length > 0 ? string.Format(s, args) : s;
        }
    }
}
