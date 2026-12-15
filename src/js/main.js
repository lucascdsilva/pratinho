// Inicialização: carrega o sql.js, lê o cofre e pede a senha (auth/login.js).
// Os dados só são abertos em startApp(), depois que a chave foi destravada.

$("restore").onchange = importBackupFile;

(async () => {
  try {
    // O .wasm vem embutido (vendor/sql-wasm-binary.js): fetch() não funciona via file://.
    SQL = await initSqlJs({ wasmBinary: from64(SQL_WASM_BASE64) });
    const hasVault = !!(await loadVault());
    landingSetMode(hasVault);
    showLogin(hasVault ? "unlock" : "setup");
  } catch (e) {
    showLoginError("Falha ao iniciar. Detalhe: " + e.message);
  }
})();

/**
 * Abre os dados com a chave destravada e desenha o app.
 * `migrating`: primeira senha criada; dados sem criptografia de versões antigas são aceitos
 * e criptografados agora. Devolve false se a pessoa preferir não continuar.
 */
async function startApp({ migrating = false } = {}) {
  const loaded = await loadSavedDb({ allowPlain: migrating });
  if (
    loaded.unreadable &&
    !confirm(
      "Não foi possível abrir os dados salvos neste navegador: foram criados com outra chave ou estão corrompidos.\n\n" +
        "Continuar com os dados originais? Os dados salvos só serão substituídos quando você fizer uma alteração ou restaurar um backup.",
    )
  ) {
    loaded.db.close();
    return false;
  }
  db = loaded.db;
  ensureExtras();
  if (migrating && !loaded.unreadable) {
    // Substitui as cópias sem criptografia (banco e histórico de backups).
    await save();
    try {
      await bkEncryptHistory();
    } catch {}
  }
  $("status").classList.toggle("quiet", loaded.persistent);
  $("status").textContent = loaded.persistent
    ? "Banco SQLite carregado."
    : "Banco carregado. Este navegador bloqueia o armazenamento local; exporte um backup antes de fechar.";
  render();
  bkInit();
  return true;
}
