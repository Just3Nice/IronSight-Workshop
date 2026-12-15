import http from "node:http";
import fs from "node:fs";
import path from "node:path";

const htmlPath = path.resolve(process.env.WORKSHOP_HTML || "");
const gunsPath = process.env.WORKSHOP_GUNS ? path.resolve(process.env.WORKSHOP_GUNS) : null;

if (!fs.existsSync(htmlPath) || !fs.statSync(htmlPath).isFile()) {
  throw new Error("WORKSHOP_HTML does not point to an existing HTML file.");
}
if (gunsPath && (!fs.existsSync(gunsPath) || !fs.statSync(gunsPath).isDirectory())) {
  throw new Error("WORKSHOP_GUNS does not point to an existing directory.");
}

const htmlDir = path.dirname(htmlPath);
const mime = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8", ".json": "application/json; charset=utf-8",
  ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg",
  ".webp": "image/webp", ".svg": "image/svg+xml", ".wasm": "application/wasm",
  ".woff": "font/woff", ".woff2": "font/woff2"
};
function safeJoin(root, relative) {
  const target = path.resolve(root, relative);
  if (target !== root && !target.startsWith(root + path.sep)) return null;
  return target;
}
const server = http.createServer((req, res) => {
  let pathname;
  try { pathname = decodeURIComponent(new URL(req.url, "http://127.0.0.1").pathname); }
  catch { res.writeHead(400).end("Bad URL"); return; }

  let file;
  if (pathname === "/" || pathname === "/index.html") file = htmlPath;
  else if (pathname === "/guns" || pathname.startsWith("/guns/")) {
    const relative = pathname === "/guns" ? "" : pathname.slice("/guns/".length);
    file = gunsPath ? safeJoin(gunsPath, relative) : null;
  } else {
    const relative = pathname.startsWith("/") ? pathname.slice(1) : pathname;
    file = safeJoin(htmlDir, relative);
  }

  if (!file || !fs.existsSync(file) || !fs.statSync(file).isFile()) {
    res.writeHead(404, { "content-type": "text/plain; charset=utf-8" }).end("Not found: " + pathname);
    return;
  }
  res.writeHead(200, {
    "content-type": mime[path.extname(file).toLowerCase()] || "application/octet-stream",
    "cache-control": "no-store",
    "access-control-allow-origin": "*"
  });
  fs.createReadStream(file).pipe(res);
});
server.listen(4179, "127.0.0.1", () => {
  console.log("Workshop 0.95 QA server: http://127.0.0.1:4179");
  console.log("HTML:", htmlPath);
  console.log("guns:", gunsPath || "not provided — /guns requests return 404");
});
