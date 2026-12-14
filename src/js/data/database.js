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

/** Persiste o banco no IndexedDB e no localStorage. Chame após toda alteração. */
function save() {
  bk.dirty = true;
  ensureExtras();
  let snapshot = db.export();
  idbWrite(snapshot)
    .then(() => {
      $("status").classList.add("quiet");
    })
    .catch(() => {});
  try {
    localStorage.setItem(
      "pratinho-db-v1",
      btoa(Array.from(db.export(), (x) => String.fromCharCode(x)).join("")),
    );
    $("status").classList.add("quiet");
    $("status").textContent = "Dados salvos neste navegador.";
  } catch (e) {
    $("status").classList.remove("quiet");
    $("status").textContent = "Não foi possível salvar localmente. Exporte um backup.";
  }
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
