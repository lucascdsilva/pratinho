// Inicialização: carrega o sql.js, abre o banco salvo (ou o inicial) e desenha a tela.

$("restore").onchange = importBackupFile;

(async () => {
  try {
    // O .wasm vem embutido (vendor/sql-wasm-binary.js): fetch() não funciona via file://.
    SQL = await initSqlJs({ wasmBinary: from64(SQL_WASM_BASE64) });
    let saved;
    try {
      saved = localStorage.getItem("pratinho-db-v1");
      localStorage.setItem("pratinho-test", "1");
      localStorage.removeItem("pratinho-test");
    } catch {}
    let cached;
    try {
      cached = await Promise.race([
        idbRead(),
        new Promise((_, reject) => setTimeout(() => reject(Error("timeout")), 1500)),
      ]);
    } catch {}
    try {
      db = new SQL.Database(saved ? from64(saved) : cached || from64(SEED));
      db.exec("SELECT id FROM recipes LIMIT 1");
    } catch {
      db = new SQL.Database(from64(SEED));
    }
    ensureExtras();
    let persist = !!cached;
    try {
      localStorage.setItem("pratinho-test", "1");
      localStorage.removeItem("pratinho-test");
      persist = true;
    } catch {}
    $("status").classList.toggle("quiet", persist);
    $("status").textContent = persist
      ? "Banco SQLite carregado."
      : "Banco carregado. Este navegador bloqueia o armazenamento local; exporte um backup antes de fechar.";
    render();
    bkInit();
  } catch (e) {
    $("status").textContent = "Falha ao iniciar o banco de dados. Detalhe: " + e.message;
  }
})();
