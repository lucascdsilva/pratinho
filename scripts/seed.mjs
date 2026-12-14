// Gera src/js/data/seed.js a partir de data/seed.sqlite.
//
// O banco inicial fica embutido em JS (base64) para o app funcionar abrindo o
// index.html direto do disco (file://), onde fetch() de arquivos locais é bloqueado.
//
// Uso: npm run seed
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const bytes = readFileSync(root + "data/seed.sqlite");

if (bytes.subarray(0, 16).toString("latin1") !== "SQLite format 3\0") {
  throw new Error("data/seed.sqlite não é um banco SQLite válido.");
}

const out =
  "// ARQUIVO GERADO por scripts/seed.mjs a partir de data/seed.sqlite — não edite à mão.\n" +
  "// Banco inicial (receitas e cardápio de 30 dias) em base64.\n" +
  `const SEED = '${bytes.toString("base64")}';\n`;

writeFileSync(root + "src/js/data/seed.js", out);
console.log(`seed.js gerado (${bytes.length} bytes de SQLite).`);
