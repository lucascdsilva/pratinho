// Gera dois arquivos a partir do index.html, com todo CSS e JS local embutido:
//
//   dist/pratinho.html  arquivo único, igual ao formato original (pode ser enviado
//                       por e-mail ou aberto direto do disco). Sem tags de PWA.
//   dist/index.html     versão para hospedar (GitHub Pages), com manifest.webmanifest
//                       e icons/ copiados ao lado — instalável como app (PWA).
//
// Uso: npm run build (o prebuild atualiza vendor/ antes)
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
if (!existsSync(root + "vendor/sql-wasm-binary.js")) {
  throw new Error("Pasta vendor/ ausente. Rode `npm install` (ou `npm run vendor`).");
}
const read = (path) => readFileSync(root + path, "utf8");

// Impede que o conteúdo embutido feche a tag antes da hora.
const safe = (code, tag) => code.replace(new RegExp(`</${tag}`, "gi"), `<\\/${tag}`);

let html = read("index.html");
let inlined = 0;

// <link rel="stylesheet" href="src/... ou vendor/..."> → <style>…</style>
html = html.replace(/<link rel="stylesheet" href="((?:src|vendor)\/[^"]+)"\s*\/?>/g, (_, href) => {
  inlined++;
  return `<style>\n${safe(read(href), "style")}</style>`;
});

// <script src="src/... ou vendor/..."></script> → <script>…</script>
html = html.replace(/<script src="((?:src|vendor)\/[^"]+)"><\/script>/g, (_, src) => {
  inlined++;
  return `<script>\n${safe(read(src), "script")}</script>`;
});

const leftover = html.match(/(?:href|src)="(?:src|vendor)\//);
if (leftover) throw new Error("Referência local não embutida: " + leftover[0]);

// Tags de PWA só na versão hospedada: por file:// o navegador bloqueia o manifest
// (erro de CORS no console) e não há instalação, então index.html e o arquivo único
// ficam sem elas.
const PWA_SLOT = /[ \t]*<!-- pwa:[^>]*-->\n?/;
if (!PWA_SLOT.test(html)) throw new Error("Marcador <!-- pwa: … --> não encontrado no index.html.");
const PWA_TAGS = `    <link rel="manifest" href="manifest.webmanifest" />
    <link rel="apple-touch-icon" href="icons/apple-touch-icon.png" />
    <meta name="mobile-web-app-capable" content="yes" />
    <meta name="apple-mobile-web-app-title" content="Pratinho" />
    <meta name="apple-mobile-web-app-status-bar-style" content="default" />
`;

// Arquivo único: sem manifest/ícones externos; o favicon vai embutido.
const svgIcon = Buffer.from(read("icons/icon.svg")).toString("base64");
const single = html
  .replace(PWA_SLOT, "")
  .replace('href="icons/icon.svg"', `href="data:image/svg+xml;base64,${svgIcon}"`);
const external = single.match(/(?:href|src)="(?!data:|https?:|#)[^"]+"/);
if (external) throw new Error("Arquivo único com referência externa: " + external[0]);

rmSync(root + "dist", { recursive: true, force: true });
mkdirSync(root + "dist", { recursive: true });
writeFileSync(root + "dist/pratinho.html", single);
writeFileSync(root + "dist/index.html", html.replace(PWA_SLOT, PWA_TAGS));
cpSync(root + "manifest.webmanifest", root + "dist/manifest.webmanifest");
cpSync(root + "icons", root + "dist/icons", { recursive: true });

const kb = (s) => (s.length / 1024).toFixed(0) + " KB";
console.log(`${inlined} arquivos embutidos.`);
console.log(`dist/pratinho.html  arquivo único (${kb(single)})`);
console.log(
  `dist/index.html     versão hospedada / PWA (${kb(html)}) + manifest.webmanifest + icons/`,
);
