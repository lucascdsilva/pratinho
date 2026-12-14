// Gera dist/pratinho.html: um arquivo único, com todo CSS e JS local embutido,
// igual ao formato original (pode ser enviado por e-mail ou aberto em qualquer lugar).
//
// Uso: npm run build (o prebuild atualiza vendor/ antes)
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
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

mkdirSync(root + "dist", { recursive: true });
writeFileSync(root + "dist/pratinho.html", html);
console.log(
  `dist/pratinho.html gerado (${inlined} arquivos embutidos, ${(html.length / 1024).toFixed(0)} KB).`,
);
