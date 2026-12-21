// Vorlage: Ordner kopieren, umbenennen (ohne "_" am Anfang!) und loslegen.
// Dieses Beispiel zeichnet eine wandernde Sinuswelle und einen Text.
(function () {
  "use strict";
  const AW = window.AsciiLive;
  let pal;

  AW.run({
    // Standardwerte – werden von "properties" in wallpaper.json überschrieben
    props: { fontSize: 14, color: "#7cfcb0", text: "Hallo AsciiLive" },

    // init läuft beim Start und wenn sich die Fenstergröße ändert (s.cols / s.rows sind dann neu)
    init(s) {
      pal = AW.gradient(["#0b1a12", s.props.color, "#ffffff"], 16).map(s.color);
    },

    // frame läuft jeden Frame. t = Sekunden seit Start (mit "speed" skaliert), dt = Zeit seit letztem Frame
    frame(s, t, dt) {
      s.clear();
      for (let x = 0; x < s.cols; x++) {
        const y = Math.round(s.rows / 2 + Math.sin(x * 0.08 + t * 1.5) * s.rows * 0.25);
        const b = 0.5 + 0.5 * Math.sin(x * 0.05 - t);
        s.put(x, y, "~", pal[(b * 15) | 0], 0.4 + b * 0.6);
      }
      const msg = s.props.text || "";
      s.text(((s.cols - msg.length) / 2) | 0, (s.rows * 0.2) | 0, msg, pal[12], 1);
    },
  });
})();
