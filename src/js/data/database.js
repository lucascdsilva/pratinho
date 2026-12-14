// Acesso ao banco SQLite (sql.js) e persistência no navegador.
//
// Esquema (ver data/seed.sqlite):
//   recipes(id, name, kind, ingredients JSON, steps)
//     kind: 'Café da manhã' | 'Lanche da tarde' | 'Refeição principal'
//     ingredients: [{ name, qty, unit, category }]
//   menu(day 1–30, slot, recipe → recipes.id)   — 120 linhas (30 dias × 4 refeições)
//   checked(week, item)                         — itens marcados na lista de compras
//   favorites(recipe)                           — criada sob demanda por ensureExtras()

/** Executa uma consulta e devolve as linhas como objetos. */
function rows(sql, args = []) {
  let s = db.prepare(sql);
  try {
    s.bind(args);
    let a = [];
    while (s.step()) a.push(s.getAsObject());
    return a;
  } finally {
    s.free();
  }
}

/** Cria tabelas que não existem no banco inicial. */
function ensureExtras() {
  db.run("CREATE TABLE IF NOT EXISTS favorites(recipe INTEGER PRIMARY KEY)");
}

// O banco é salvo em duas cópias: IndexedDB (principal) e localStorage (reserva, para
// navegadores que bloqueiam o IndexedDB). As cópias são criptografadas com a chave do cofre
// (security/vault.js) e guardam quando foram salvas: no carregamento vence a mais recente.
// A data entra na criptografia (AAD), então não dá para trocá-la sem invalidar a cópia.
const LS_DB_KEY = "pratinho-db-v1";
const LS_SAVED_AT_KEY = "pratinho-db-v1-saved-at";

/** Data da última gravação (ms). Sempre cresce, mesmo se o relógio do sistema voltar. */
let lastSavedAt = 0;

/**
 * false quando a leitura do IndexedDB falhou na abertura: nesse caso ele pode conter
 * dados que não foram carregados, e gravar por cima os apagaria.
 */
let idbWritable = true;

/** Gravações em fila: a criptografia é assíncrona, e uma gravação antiga não pode vencer. */
let saveQueue = Promise.resolve();

const dbContext = (savedAt) => "pratinho-db|" + savedAt;

/** Persiste o banco (criptografado) no IndexedDB e no localStorage. Chame após toda alteração. */
function save() {
  bk.dirty = true;
  ensureExtras();
  const bytes = db.export();
  const savedAt = (lastSavedAt = Math.max(Date.now(), lastSavedAt + 1));
  saveQueue = saveQueue.then(() => persistDb(bytes, savedAt));
  return saveQueue;
}

async function persistDb(bytes, savedAt) {
  const status = (ok) => {
    $("status").classList.toggle("quiet", ok);
    $("status").textContent = ok
      ? "Dados salvos neste navegador."
      : "Não foi possível salvar localmente. Exporte um backup.";
  };
  let blob;
  try {
    blob = await encryptBlob(bytes, dbContext(savedAt));
  } catch {
    return status(false);
  }
  let ok = false;
  try {
    // Dados antes da data: se os dados falharem, a data antiga continua valendo.
    localStorage.setItem(LS_DB_KEY, toB64(blob));
    localStorage.setItem(LS_SAVED_AT_KEY, String(savedAt));
    ok = true;
  } catch {}
  if (idbWritable) {
    try {
      await idbWrite(blob, savedAt);
      ok = true;
    } catch {}
  }
  status(ok);
}

/**
 * Abre o banco salvo mais recente (IndexedDB ou localStorage) ou, se não houver, o inicial.
 * Cópias sem criptografia (de versões antigas) só são aceitas com `allowPlain`, na migração.
 * Devolve { db, persistent, unreadable }:
 *   persistent → há onde gravar as próximas alterações
 *   unreadable → existiam cópias salvas, mas nenhuma abriu (chave errada ou corrompidas);
 *                nesse caso `db` é o banco inicial e quem chamou decide se continua
 */
async function loadSavedDb({ allowPlain = false } = {}) {
  const copies = [];
  let idbOK = true;
  try {
    const copy = await withTimeout(idbRead(), 5000);
    if (copy) copies.push({ ...copy, source: "idb" });
  } catch {
    idbOK = false;
  }
  let lsOK = false;
  try {
    const text = localStorage.getItem(LS_DB_KEY);
    if (text)
      copies.push({
        bytes: from64(text),
        savedAt: Number(localStorage.getItem(LS_SAVED_AT_KEY)) || 0,
        source: "ls",
      });
    localStorage.setItem("pratinho-test", "1");
    localStorage.removeItem("pratinho-test");
    lsOK = true;
  } catch {}

  idbWritable = idbWritable && idbOK;
  const persistent = idbWritable || lsOK;

  // Mais recente primeiro. Empate (cópias de versões antigas, sem data): IndexedDB.
  copies.sort((a, b) => b.savedAt - a.savedAt || (a.source === "idb" ? -1 : 1));
  for (const copy of copies) {
    let candidate;
    try {
      const bytes = isEncrypted(copy.bytes)
        ? await decryptBlob(copy.bytes, dbContext(copy.savedAt))
        : allowPlain
          ? copy.bytes
          : null;
      if (!bytes) continue;
      candidate = new SQL.Database(bytes);
      candidate.exec("SELECT id FROM recipes LIMIT 1");
      lastSavedAt = copy.savedAt;
      return { db: candidate, persistent, unreadable: false };
    } catch {
      candidate?.close(); // chave errada ou cópia corrompida: tenta a próxima
    }
  }
  return { db: new SQL.Database(from64(SEED)), persistent, unreadable: copies.length > 0 };
}

function recipe(id) {
  return rows("SELECT * FROM recipes WHERE id=?", [id])[0];
}

/** Refeições dos dias a..b (inclusive), ordenadas por dia e horário. */
function meals(a, b) {
  return rows(
    "SELECT m.day,m.slot,r.* FROM menu m JOIN recipes r ON r.id=m.recipe WHERE day BETWEEN ? AND ? ORDER BY day, CASE slot WHEN 'Café da manhã' THEN 1 WHEN 'Almoço' THEN 2 WHEN 'Lanche da tarde' THEN 3 ELSE 4 END",
    [a, b],
  );
}

/** Decodifica base64 (SEED e cópia do localStorage) em bytes. */
function from64(s) {
  return Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
}
