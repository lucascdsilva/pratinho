// Copia as bibliotecas de terceiros para vendor/ e gera o CSS do Tailwind,
// para o app funcionar 100% offline (sem CDN).
//
// vendor/ não é versionado: roda sozinho no `npm install` (postinstall) e antes
// do `npm run build` (prebuild). Rode à mão ao usar uma classe do Tailwind nova
// no index.html ou em src/js, pois o CSS só contém as classes usadas.
//
// Uso: npm run vendor
import { execFileSync } from "node:child_process";
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const mod = (path) => root + "node_modules/" + path;
const version = (pkg) => JSON.parse(readFileSync(mod(pkg + "/package.json"), "utf8")).version;

mkdirSync(root + "vendor/licenses", { recursive: true });

// Alpine.js (seletor de tema e toast)
copyFileSync(mod("alpinejs/dist/cdn.min.js"), root + "vendor/alpine.min.js");
// O pacote npm do Alpine não inclui o arquivo de licença: registra a licença declarada.
const alpine = JSON.parse(readFileSync(mod("alpinejs/package.json"), "utf8"));
writeFileSync(
  root + "vendor/licenses/alpinejs.txt",
  `alpinejs ${alpine.version} — licença ${alpine.license}.\n` +
    `Texto completo: https://github.com/alpinejs/alpine/blob/main/LICENSE.md\n`,
);

// sql.js (SQLite em WebAssembly). O navegador não deixa fetch() ler o .wasm via
// file://, então o binário vai embutido em base64 e é passado em initSqlJs({ wasmBinary }).
copyFileSync(mod("sql.js/dist/sql-wasm.js"), root + "vendor/sql-wasm.js");
copyFileSync(mod("sql.js/LICENSE"), root + "vendor/licenses/sql.js.txt");
const wasm = readFileSync(mod("sql.js/dist/sql-wasm.wasm"));
writeFileSync(
  root + "vendor/sql-wasm-binary.js",
  `// ARQUIVO GERADO por scripts/vendor.mjs — sql.js ${version("sql.js")} (sql-wasm.wasm em base64).\n` +
    `const SQL_WASM_BASE64 = '${wasm.toString("base64")}';\n`,
);

// Tailwind: gera só as classes usadas no projeto (config em tailwind.config.js).
copyFileSync(mod("tailwindcss/LICENSE"), root + "vendor/licenses/tailwindcss.txt");
execFileSync(
  mod(".bin/tailwindcss"),
  ["-c", "tailwind.config.js", "-i", "src/styles/tailwind.input.css", "-o", "vendor/tailwind.css"],
  { cwd: root, stdio: ["ignore", "ignore", "inherit"] },
);

console.log(
  `vendor/ atualizado: alpinejs ${version("alpinejs")}, sql.js ${version("sql.js")}, ` +
    `tailwindcss ${version("tailwindcss")}.`,
);
