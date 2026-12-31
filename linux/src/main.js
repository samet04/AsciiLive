// Einstieg: Startoptionen des Browsers setzen, dafür sorgen, dass es nur eine Instanz gibt, dann app.js starten.
"use strict";
const { app } = require("electron"), { proxy, log, info, support, mode, restart } = require("./env");
app.setName("AsciiLive"); app.setPath("userData", require("path").join(app.getPath("appData"), "AsciiLive")); app.setDesktopName("asciilive.desktop");

const has = (n) => process.argv.includes(n);
if (has("--version")) { console.log(app.getVersion()); app.exit(0); }
else if (has("--support")) app.whenReady().then(() => support.file(require("./settings").load().s)).then((f) => { console.log(f); app.exit(0); }, (e) => { console.error(e); app.exit(1); }); // falls die App gar nicht erst startet
else if (!app.requestSingleInstanceLock({ args: process.argv.slice(1) })) app.exit(0);
else if (mode() === "x11" && process.env.WAYLAND_DISPLAY && process.env.DISPLAY && !process.argv.some((a) => a.startsWith("--ozone-platform"))) {
  // Ein Fenster hinter alle anderen legen kann Electron nur über X11. Unter Wayland läuft es deshalb über XWayland, und das muss beim Start feststehen.
  restart([...process.argv.slice(app.isPackaged ? 1 : 2), "--ozone-platform=x11"]); app.exit(0);
} else {
  support.begin(process.argv.slice(app.isPackaged ? 1 : 2));
  const sw = (k, v) => app.commandLine.appendSwitch(k, v), { load } = require("./settings");
  // Unterhalb der Seiten: Der Browser löst nur diese Namen auf, alles andere führt ins Leere
  const st = load().s, lock = !st.userNetwork && !proxy(); support.detail = st.debugLog; info("Network lock " + (lock ? "on" : st.userNetwork ? "off (allowed by the user)" : "off (proxy)"));
  if (lock) sw("host-resolver-rules", "MAP * ~NOTFOUND , EXCLUDE *.open-meteo.com , EXCLUDE samet04.github.io , EXCLUDE api.github.com");
  sw("disable-background-timer-throttling"); sw("disable-renderer-backgrounding"); sw("disable-backgrounding-occluded-windows"); sw("force-webrtc-ip-handling-policy", "disable_non_proxied_udp"); sw("autoplay-policy", "no-user-gesture-required");
  sw("enable-unsafe-swiftshader"); // ohne brauchbare Grafikkarte (virtuelle Maschinen) rechnet die CPU die 3D-Szenen
  sw("disable-features", "CalculateNativeWinOcclusion,HardwareMediaKeyHandling,MediaSessionService"); // kein Eintrag in der Mediensteuerung
  process.on("uncaughtException", (e) => log("Unhandled: " + (e.stack || e))); process.on("unhandledRejection", (e) => log("Unhandled: " + ((e && e.stack) || e)));
  const main = require("./app");
  app.on("second-instance", (_, argv) => { if (argv.includes("--quit")) main.quit(); else if (app.isReady() && !argv.includes("--hidden")) main.showGallery(); });
  app.on("window-all-closed", () => { /* läuft im Hintergrund weiter */ });
  app.on("before-quit", main.quit); for (const sig of ["SIGTERM", "SIGINT", "SIGHUP"]) process.on(sig, main.quit);
  app.whenReady().then(() => main.start(process.argv)).catch((e) => { log("Start: " + (e.stack || e)); app.exit(1); });
  if (process.env.ASCIILIVE_TEST && !app.isPackaged) require(process.env.ASCIILIVE_TEST)(main);
}
