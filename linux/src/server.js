// Liefert Oberfläche und Wallpaper aus. In Electron unter https://….asciilive.example (kein Netzwerk, alles bleibt im Programm),
// für das Hilfsprogramm unter Sway & Co. über 127.0.0.1 mit einem zufälligen Schlüssel im Pfad.
"use strict";
const fs = require("fs"), path = require("path"), http = require("http"), crypto = require("crypto"), { Readable } = require("stream");
const { dirs, log } = require("./env"), { HOST } = require("./library");

const MAX_RANGE = 4 * 1024 * 1024;
const MIME = {
  html: "text/html; charset=utf-8", htm: "text/html; charset=utf-8", js: "text/javascript; charset=utf-8", mjs: "text/javascript; charset=utf-8", json: "application/json; charset=utf-8", css: "text/css; charset=utf-8",
  png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", webp: "image/webp", avif: "image/avif", bmp: "image/bmp", ico: "image/x-icon", gif: "image/gif", svg: "image/svg+xml",
  mp4: "video/mp4", m4v: "video/mp4", webm: "video/webm", mov: "video/quicktime", mp3: "audio/mpeg", m4a: "audio/mp4", ogg: "audio/ogg", oga: "audio/ogg", wav: "audio/wav",
  woff2: "font/woff2", woff: "font/woff", ttf: "font/ttf", otf: "font/otf", wasm: "application/wasm", txt: "text/plain; charset=utf-8", md: "text/plain; charset=utf-8", csv: "text/plain; charset=utf-8", glsl: "text/plain; charset=utf-8", vert: "text/plain; charset=utf-8", frag: "text/plain; charset=utf-8",
};

/** Fremde Wallpaper dürfen nur an ihren eigenen Ordner und die Engine; mit network zusätzlich an verschlüsselte Adressen. */
function policy(base, name, network, media) {
  const folder = "/" + encodeURIComponent(name) + "/", self = base + folder + " " + base + "/_shared/", net = network ? " https:" : "", m = media ? " " + media + folder : "";
  return `default-src ${self} blob: data:${net}; script-src ${self} blob: 'unsafe-inline' 'unsafe-eval'${net}; style-src ${self} 'unsafe-inline'${net}; ` +
    `media-src ${self}${m} blob: data:${net}; connect-src ${self}${m} blob: data:${net}${network ? " wss:" : ""}; worker-src ${self} blob:; frame-src 'none'; object-src 'none'; form-action 'none'; base-uri 'none'; sandbox allow-scripts allow-same-origin`;
}

/** @returns {{status:number, headers:object, file?:string, from?:number, to?:number}} */
function serve(source, pathname, range, { base, media, network }) {
  const none = { status: 404, headers: {} };
  let p; try { p = decodeURIComponent(pathname).replace(/\\/g, "/").replace(/^\/+/, ""); } catch { return none; }
  const name = p.split("/")[0];
  if (!name || p.includes("\0")) return none;
  const foreign = source === "user" || source === "community", root = foreign && name === "_shared" ? dirs.builtin : dirs[source];
  const file = path.resolve(root, p), dir = source === "ui" ? path.resolve(root) : path.resolve(root, name);
  if (name === "." || name === ".." || !file.startsWith(dir + path.sep)) return none;
  let st; try { st = fs.statSync(file); if (!st.isFile()) return none; if (foreign && !fs.realpathSync(file).startsWith(fs.realpathSync(dir) + path.sep)) return none; } catch { return none; }
  const headers = { "Content-Type": MIME[path.extname(file).slice(1).toLowerCase()] || "application/octet-stream", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff", "Referrer-Policy": "no-referrer", "X-DNS-Prefetch-Control": "off", "Accept-Ranges": "bytes" };
  if (foreign) headers["Content-Security-Policy"] = policy(base, name, network, media); else headers["Access-Control-Allow-Origin"] = "*";
  const m = /^bytes=(\d*)-(\d*)$/.exec((range || "").trim());
  if (m && (m[1] || m[2])) {
    let from, to = st.size - 1;
    if (!m[1]) from = Math.max(0, st.size - +m[2]); else { from = +m[1]; if (m[2]) to = Math.min(to, +m[2]); }
    if (from > to) return { status: 416, headers: { "Content-Range": "bytes */" + st.size } };
    to = Math.min(to, from + MAX_RANGE - 1);
    Object.assign(headers, { "Content-Range": `bytes ${from}-${to}/${st.size}`, "Content-Length": String(to - from + 1) });
    return { status: 206, headers, file, from, to };
  }
  headers["Content-Length"] = String(st.size);
  return { status: 200, headers, file, from: 0, to: st.size - 1 };
}
const stream = (r) => (r.to < r.from ? Readable.from([]) : fs.createReadStream(r.file, { start: r.from, end: r.to }));

const OPEN = new Set(["api.open-meteo.com", "geocoding-api.open-meteo.com", "samet04.github.io"]);
/** Alle https-Anfragen der Fenster laufen hier durch. Was nicht zu AsciiLive gehört, kommt nur zu diesen drei Adressen hinaus. */
function install(session, network) {
  const { net } = require("electron");
  const sources = Object.fromEntries(Object.entries(HOST).map(([k, h]) => [h, k]));
  session.protocol.handle("https", async (req) => {
    const u = new URL(req.url), src = sources[u.hostname];
    if (src) {
      const r = serve(src === "media" ? "user" : src, u.pathname, req.headers.get("range"), { base: "https://" + u.hostname, media: src === "user" ? "https://" + HOST.media : null, network: src === "user" && network });
      if (src === "media") { delete r.headers["Content-Security-Policy"]; if (!/^(video|audio|image)\//.test(r.headers["Content-Type"] || "")) return new Response(null, { status: 404 }); r.headers["Access-Control-Allow-Origin"] = "*"; }
      return new Response(r.file && req.method !== "HEAD" ? Readable.toWeb(stream(r)) : null, { status: r.status, headers: r.headers });
    }
    if (!OPEN.has(u.hostname) && !network) return new Response(null, { status: 403 });
    return net.fetch(req, { bypassCustomProtocolHandlers: true });
  });
  session.webRequest.onBeforeRequest((d, cb) => { const p = d.url.split(":")[0]; cb({ cancel: !(["https", "blob", "data", "about", "devtools", "chrome-extension"].includes(p) || (p === "wss" && network)) }); });
}

/** Für layer.py: je Quelle ein eigener Port, damit fremde Wallpaper eine eigene Herkunft haben. */
async function local(network) {
  const token = crypto.randomBytes(18).toString("hex"), base = {}, servers = [];
  for (const src of ["builtin", "user", "community"]) {
    const s = http.createServer((req, res) => {
      const u = new URL(req.url, "http://127.0.0.1"), pre = "/" + token;
      if (!u.pathname.startsWith(pre + "/") || !["GET", "HEAD"].includes(req.method) || !/^127\.0\.0\.1:/.test(req.headers.host || "")) { res.writeHead(404); res.end(); return; }
      const r = serve(src, u.pathname.slice(pre.length), req.headers.range, { base: base[src], network: src === "user" && network });
      res.writeHead(r.status, r.headers);
      if (r.file && req.method !== "HEAD") stream(r).on("error", (e) => { log("File: " + e.message); res.destroy(); }).pipe(res); else res.end();
    });
    await new Promise((ok, no) => { s.once("error", no); s.listen(0, "127.0.0.1", ok); });
    base[src] = "http://127.0.0.1:" + s.address().port + "/" + token; servers.push(s);
  }
  return { url: (u) => { const x = new URL(u); for (const k of Object.keys(base)) if (x.hostname === HOST[k]) return base[k] + x.pathname + x.search; return u; }, close: () => servers.forEach((s) => { s.closeAllConnections(); s.close(); }) };
}

module.exports = { install, local, serve, policy };
