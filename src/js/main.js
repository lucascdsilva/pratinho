// Inicialização: carrega o sql.js, abre o banco salvo (ou o inicial) e desenha a tela.

$("restore").onchange = importBackupFile;

(async () => {
  try {
    // O .wasm vem embutido (vendor/sql-wasm-binary.js): fetch() não funciona via file://.
    SQL = await initSqlJs({ wasmBinary: from64(SQL_WASM_BASE64) });
    const loaded = await loadSavedDb();
    db = loaded.db;
    ensureExtras();
    $("status").classList.toggle("quiet", loaded.persistent);
    $("status").textContent = loaded.persistent
      ? "Banco SQLite carregado."
      : "Banco carregado. Este navegador bloqueia o armazenamento local; exporte um backup antes de fechar.";
    render();
    bkInit();
  } catch (e) {
    $("status").textContent = "Falha ao iniciar o banco de dados. Detalhe: " + e.message;
  }
})();
