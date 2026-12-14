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
// navegadores que bloqueiam o IndexedDB). Cada cópia guarda quando foi salva, e no
// carregamento vence a mais recente. Assim, se uma gravação falhar, a cópia
// desatualizada nunca é escolhida no lugar da outra.
const LS_DB_KEY = "pratinho-db-v1";
const LS_SAVED_AT_KEY = "pratinho-db-v1-saved-at";

/** Data da última gravação (ms). Sempre cresce, mesmo se o relógio do sistema voltar. */
let lastSavedAt = 0;

/**
 * false quando a leitura do IndexedDB falhou na abertura: nesse caso ele pode conter
 * dados que não foram carregados, e gravar por cima os apagaria.
 */
let idbWritable = true;

/** Persiste o banco no IndexedDB e no localStorage. Chame após toda alteração. */
function save() {
  bk.dirty = true;
  ensureExtras();
  const bytes = db.export();
  const savedAt = (lastSavedAt = Math.max(Date.now(), lastSavedAt + 1));
  const saved = () => {
    $("status").classList.add("quiet");
    $("status").textContent = "Dados salvos neste navegador.";
  };
  let lsOK = false;
  try {
    // Dados antes da data: se os dados falharem, a data antiga continua valendo.
    localStorage.setItem(
      LS_DB_KEY,
      btoa(Array.from(bytes, (x) => String.fromCharCode(x)).join("")),
    );
    localStorage.setItem(LS_SAVED_AT_KEY, String(savedAt));
    lsOK = true;
    saved();
  } catch {}
  const failed = () => {
    if (lsOK) return;
    $("status").classList.remove("quiet");
    $("status").textContent = "Não foi possível salvar localmente. Exporte um backup.";
  };
  if (idbWritable) idbWrite(bytes, savedAt).then(saved, failed);
  else failed();
}

/**
 * Abre o banco salvo mais recente (IndexedDB ou localStorage) ou, se não houver, o inicial.
 * Devolve { db, persistent }: persistent indica se há onde gravar as próximas alterações.
 */
async function loadSavedDb() {
  const copies = [];
  let idbOK = true;
  try {
    const copy = await Promise.race([
      idbRead(),
      new Promise((_, reject) => setTimeout(() => reject(Error("timeout")), 5000)),
    ]);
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

  idbWritable = idbOK;

  // Mais recente primeiro. Empate (cópias de versões antigas, sem data): IndexedDB.
  copies.sort((a, b) => b.savedAt - a.savedAt || (a.source === "idb" ? -1 : 1));
  for (const copy of copies) {
    let candidate;
    try {
      candidate = new SQL.Database(copy.bytes);
      candidate.exec("SELECT id FROM recipes LIMIT 1");
      lastSavedAt = copy.savedAt;
      return { db: candidate, persistent: idbOK || lsOK };
    } catch {
      candidate?.close(); // cópia corrompida: tenta a próxima
    }
  }
  return { db: new SQL.Database(from64(SEED)), persistent: idbOK || lsOK };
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
