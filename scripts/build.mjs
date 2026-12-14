// Gera dist/pratinho.html: um arquivo único, com todo CSS e JS local embutido,
// igual ao formato original (pode ser enviado por e-mail ou aberto em qualquer lugar).
//
// Uso: npm run build
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const read = (path) => readFileSync(root + path, "utf8");

// Impede que o conteúdo embutido feche a tag antes da hora.
const safe = (code, tag) => code.replace(new RegExp(`</${tag}`, "gi"), `<\\/${tag}`);

let html = read("index.html");
let inlined = 0;

// <link rel="stylesheet" href="src/..."> → <style>…</style>
html = html.replace(/<link rel="stylesheet" href="(src\/[^"]+)"\s*\/?>/g, (_, href) => {
  inlined++;
  return `<style>\n${safe(read(href), "style")}</style>`;
});

// <script src="src/..."></script> → <script>…</script> (CDNs externos ficam como estão)
html = html.replace(/<script src="(src\/[^"]+)"><\/script>/g, (_, src) => {
  inlined++;
  return `<script>\n${safe(read(src), "script")}</script>`;
});

const leftover = html.match(/(?:href|src)="src\//);
if (leftover) throw new Error("Referência local não embutida: " + leftover[0]);

mkdirSync(root + "dist", { recursive: true });
writeFileSync(root + "dist/pratinho.html", html);
console.log(
  `dist/pratinho.html gerado (${inlined} arquivos embutidos, ${(html.length / 1024).toFixed(0)} KB).`,
);
