// Spicetify-Extension: liefert die Spotify-Warteschlange an das AsciiLive-BeoSound-Wallpaper.
// Der neue Spotify-Client hat kein Node, also postet die Extension die Queue per fetch an
// den Loopback-Server der App (127.0.0.1:32123/beosound-queue); die App legt queue.json
// in den BeoSound-Ordner, das Wallpaper liest sie mit fetch("queue.json").
// Aktivieren/deaktivieren ueber die Spicetify-Extensions-Liste (spicetify config extensions ...).
(() => {
  window.__alExtBoot = Date.now();
  window.__alExtLog = [];
  const ENDPOINT = "http://127.0.0.1:32123/beosound-queue";
  const b64 = (bytes) => {
    const T = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
    let o = "";
    for (let i = 0; i < bytes.length; i += 3) {
      const v = (bytes[i] << 16) | ((bytes[i + 1] || 0) << 8) | (bytes[i + 2] || 0);
      for (let j = 0; j < 4; j++) o += i + j < bytes.length ? T[(v >> (18 - 6 * j)) & 63] : "=";
    }
    return o;
  };
  // Cover als rohe 64x64-RGB-Werte, wie die Medienabdeckung der App (hier feiner)
  async function art(url) {
    if (!url) return null;
    // der Client liefert "spotify:image:<hash>"; die oeffentliche CDN-Form ist i.scdn.co
    let u = url;
    if (u.startsWith("spotify:image:")) u = "https://i.scdn.co/image/" + u.slice("spotify:image:".length);
    try {
      const r = await fetch(u);
      if (!r.ok) return null;
      const img = await createImageBitmap(await r.blob());
      const c = document.createElement("canvas");
      c.width = 64;
      c.height = 64;
      const g = c.getContext("2d");
      g.drawImage(img, 0, 0, 64, 64);
      const d = g.getImageData(0, 0, 64, 64).data;
      const rgb = new Uint8Array(64 * 64 * 3);
      for (let i = 0; i < 64 * 64; i++) {
        rgb[i * 3] = d[i * 4];
        rgb[i * 3 + 1] = d[i * 4 + 1];
        rgb[i * 3 + 2] = d[i * 4 + 2];
      }
      return b64(rgb);
    } catch {
      return null;
    }
  }
  function trackMeta(t) {
    const ct = (t && t.contextTrack) || t || {};
    return ct.metadata || {};
  }
  async function tick() {
    const q = window.Spicetify && window.Spicetify.Queue;
    if (!q) return;
    const cur = trackMeta(q.track);
    const items = [];
    for (const t of (q.nextTracks || []).slice(0, 6)) {
      const m = trackMeta(t);
      items.push({
        title: m.title || "",
        artist: m.artist_name || "",
        album: m.album_title || "",
        art: await art(m.image_large_url || m.image_url || m.image_xlarge_url),
      });
    }
    const out = JSON.stringify({
      updated: Date.now(),
      playing: { title: cur.title || "", artist: cur.artist_name || "", album: cur.album_title || "" },
      queue: items,
    });
    try {
      const r = await fetch(ENDPOINT, { method: "POST", body: out });
      window.__alExtLog.push("post " + r.status + " q=" + items.length);
    } catch (e) {
      window.__alExtLog.push("err " + e);
    }
  }
  tick().catch((e) => window.__alExtLog.push("tick " + e));
  setInterval(() => { tick().catch((e) => window.__alExtLog.push("tick " + e)); }, 5000);
})();