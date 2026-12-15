// Servidor local simples (sem dependências) para validar a versão publicada.
//
// Uso: npm run serve            → serve dist/ em http://localhost:4173/
//      node scripts/serve.mjs <pasta> <porta>
//      HOST=0.0.0.0 npm run serve → acessível por outros aparelhos da rede (sem HTTPS: sem
//                                   service worker nem instalação completa no celular)
//
// "localhost" conta como origem segura: service worker, uso offline e instalação como app
// funcionam como no GitHub Pages. Também é usado pelos testes (tests/).
import { createReadStream, statSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join, normalize, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".webmanifest": "application/manifest+json; charset=utf-8",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".wasm": "application/wasm",
};

/** Sobe o servidor e devolve { server, url }. */
export function serve(dir, port = 4173, host = "127.0.0.1") {
  const root = resolve(dir);
  const server = createServer((req, res) => {
    const path = decodeURIComponent(new URL(req.url, "http://x").pathname);
    let file = normalize(join(root, path));
    if (!file.startsWith(root)) return send(res, 403, "Proibido");
    try {
      if (statSync(file).isDirectory()) file = join(file, "index.html");
      const size = statSync(file).size;
      res.writeHead(200, {
        "Content-Type": TYPES[extname(file)] || "application/octet-stream",
        "Content-Length": size,
        // Como o GitHub Pages: o service worker precisa ignorar este cache para atualizar.
        "Cache-Control": "max-age=600",
      });
      createReadStream(file).pipe(res);
    } catch {
      send(res, 404, "Não encontrado");
    }
  });
  return new Promise((ok, fail) => {
    server.once("error", fail);
    server.listen(port, host, () =>
      ok({ server, url: `http://${host}:${server.address().port}/` }),
    );
  });
}

function send(res, status, text) {
  res.writeHead(status, { "Content-Type": "text/plain; charset=utf-8" });
  res.end(text);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const dir = process.argv[2] || fileURLToPath(new URL("../dist", import.meta.url));
  const port = Number(process.argv[3] || process.env.PORT || 4173);
  const { url } = await serve(dir, port, process.env.HOST || "127.0.0.1");
  console.log(`Servindo ${dir} em ${url.replace("127.0.0.1", "localhost")} (Ctrl+C para parar)`);
}
