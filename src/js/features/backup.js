// Backup: cópias automáticas (IndexedDB + pasta externa), histórico,
// exportação/importação de backup e restauração dos dados originais.
//
// Tudo é criptografado com a chave do cofre (security/vault.js):
//   - histórico local (IndexedDB): blobs criptografados com a chave atual
//   - arquivos (.pratinho, exportação e pasta externa): levam no cabeçalho a chave protegida
//     pela senha e pelo código de recuperação, e abrem em qualquer navegador
// A importação também aceita .sqlite sem criptografia (backups de versões antigas).

const bk = {
  folder: null,
  enabled: true,
  last: 0,
  lastExternal: 0,
  error: "",
  busy: false,
  dirty: true,
  history: [],
  ready: false,
  legacyFiles: 0, // backups .sqlite sem criptografia na pasta externa (versões anteriores)
  persisted: undefined, // armazenamento persistente: true, false, null (sem suporte), undefined (verificando)
};
const BK_INTERVAL = 300000;
async function bkStore(key, value) {
  const d = await openStore();
  return new Promise((resolve, reject) => {
    const t = d.transaction("data", arguments.length === 2 ? "readwrite" : "readonly"),
      s = t.objectStore("data"),
      r = arguments.length === 2 ? s.put(value, key) : s.get(key);
    t.oncomplete = () => resolve(r.result);
    t.onerror = () => reject(t.error);
    t.onabort = () => reject(t.error);
  });
}
function bkDate(t) {
  return t ? new Date(t).toLocaleString("pt-BR") : "Ainda não realizado";
}
function bkSettings() {
  return bkStore("backup-settings", { enabled: bk.enabled, lastExternal: bk.lastExternal });
}
function bkUI() {
  if (tab === "Backup" && $("backupView")) $("backupView").innerHTML = bkMarkup();
}
function bkMarkup() {
  return `<div class="bk-heading"><h2>Backup e segurança</h2><p>Proteja suas receitas, cardápios e compras.</p></div><section class="bk-card"><div class="bk-row"><div class="bk-icon">⟳</div><div class="bk-grow"><strong>Backup automático</strong><small>${bk.enabled ? "Ativado · a cada 5 minutos" : "Desativado"}</small></div><button class="bk-switch" role="switch" aria-label="Backup automático" aria-checked="${bk.enabled}" onclick="bkToggle()"><span></span></button></div><div class="bk-row"><span>Última cópia local</span><span>${esc(bkDate(bk.last))}</span></div><div class="bk-row"><span>Última gravação na pasta</span><span>${esc(bkDate(bk.lastExternal))}</span></div><div class="bk-row"><span>Próxima tentativa</span><span>${bk.enabled ? esc(bkDate(bk.next)) : "Pausado"}</span></div><div class="bk-row"><span>Histórico local</span><span>${bk.history.length} / 30</span></div>${bkStorageRow()}<button class="bk-main" onclick="bkRun(true)" ${bk.busy || !bk.ready ? "disabled" : ""}>${bk.busy ? "Salvando…" : "Fazer backup agora"}</button><p class="bk-note" role="status">${esc(bk.error || "As cópias automáticas ocorrem enquanto o sistema está aberto.")}</p></section><h3 class="bk-label">PASTA DE DESTINO</h3><section class="bk-card"><div class="bk-row"><div class="bk-icon">▱</div><div class="bk-grow"><strong>${esc(bk.folder?.name || "Nenhuma pasta selecionada")}</strong><small>${bk.folder ? "Pasta externa vinculada" : "Selecione uma pasta local ou sincronizada na nuvem"}</small></div></div><button class="bk-link" onclick="bkChoose()">${bk.folder ? "Alterar pasta" : "Selecionar pasta"}</button>${bk.folder ? '<button class="bk-link" onclick="bkAuthorize()">Autorizar acesso novamente</button><button class="bk-link bk-danger" onclick="bkUnlink()">Desvincular pasta</button>' : ""}${bk.folder && bk.legacyFiles ? `<p class="bk-note bk-warning" role="alert">Esta pasta tem ${bk.legacyFiles} backup(s) .sqlite de versões anteriores, <strong>sem criptografia</strong>.</p><button class="bk-link bk-danger" onclick="bkPurgeLegacy()">Apagar backups antigos sem criptografia</button>` : ""}<p class="bk-note">${typeof window.showDirectoryPicker === "function" ? "Se escolher uma pasta sincronizada, o aplicativo de nuvem fará o envio." : "Este navegador não disponibiliza seleção de pasta. Use o histórico local e exportação manual."} Não há sincronização de registros entre aparelhos.</p></section><h3 class="bk-label">SEGURANÇA</h3><section class="bk-card"><div class="bk-row"><div class="bk-icon"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg></div><div class="bk-grow"><strong>Dados criptografados</strong><small>Receitas, cardápio e backups só abrem com a sua senha ou o código de recuperação</small></div></div>${idleLockMarkup()}<button class="bk-link" onclick="securityChangePassword()">Alterar senha <span>›</span></button><button class="bk-link" onclick="securityNewRecoveryCode()">Gerar novo código de recuperação <span>›</span></button></section><h3 class="bk-label">GERENCIAMENTO</h3><section class="bk-card"><button class="bk-link" onclick="bkHistory()">Histórico de backups <span>›</span></button>${IS_INSTALLED ? "" : '<button class="bk-link" onclick="installDialog()">Instalar o app <span>›</span></button>'}<button class="bk-link" onclick="downloadDB()">Exportar backup criptografado <span>›</span></button><button class="bk-link" onclick="document.getElementById('restore').click()">Restaurar arquivo de backup <span>›</span></button><button class="bk-link bk-danger" onclick="resetDB()">Restaurar dados originais <span>›</span></button></section><p class="bk-note">O histórico local pode ser perdido se os dados do navegador forem apagados. Mantenha uma cópia externa. Sem a senha ou o código de recuperação, não há como abrir os dados nem os backups.</p>`;
}
const BK_STORAGE_STATES = {
  true: ["Protegido", ""],
  false: [
    "Pode ser apagado",
    "O navegador pode apagar os dados deste app se faltar espaço ou depois de um tempo sem uso. Instale o app na tela inicial e mantenha um backup fora do aparelho.",
  ],
  null: ["Sem suporte", ""],
  undefined: ["Verificando…", ""],
};
function bkStorageRow() {
  const [label, warning] = BK_STORAGE_STATES[bk.persisted];
  return `<div class="bk-row"><span>Armazenamento neste aparelho</span><span>${label}</span></div>${warning ? `<p class="bk-note bk-warning">${warning}</p>` : ""}`;
}
/**
 * Pede ao navegador para não apagar os dados do app (IndexedDB, localStorage) quando faltar
 * espaço. Chrome e Safari decidem sozinhos (app instalado costuma ganhar); o Firefox pergunta.
 */
async function bkPersist() {
  if (!navigator.storage?.persist) {
    bk.persisted = null;
  } else {
    try {
      bk.persisted = (await navigator.storage.persisted()) || (await navigator.storage.persist());
    } catch {
      bk.persisted = false;
    }
  }
  bkUI();
}
async function bkInit() {
  bkPersist();
  try {
    const [settings, folder, history] = await Promise.all([
      bkStore("backup-settings"),
      bkStore("backup-folder"),
      bkStore("backup-history"),
    ]);
    if (settings) {
      bk.enabled = settings.enabled !== false;
      bk.lastExternal = settings.lastExternal || 0;
    }
    bk.folder = folder || null;
    bk.history = Array.isArray(history) ? history : [];
    bk.last = bk.history[0]?.time || 0;
  } catch (e) {
    bk.error = "Histórico local indisponível: " + e.message;
  }
  bk.ready = true;
  bk.next = Date.now() + BK_INTERVAL;
  bkUI();
  setInterval(() => {
    if (
      bk.enabled &&
      db &&
      !document.body.classList.contains("auth-locked") &&
      Date.now() >= bk.next
    )
      bkRun(false);
  }, 15000);
  document.addEventListener("visibilitychange", () => {
    if (
      !document.hidden &&
      bk.enabled &&
      db &&
      !document.body.classList.contains("auth-locked") &&
      Date.now() >= bk.next
    )
      bkRun(false);
  });
}
async function bkToggle() {
  bk.enabled = !bk.enabled;
  bk.next = Date.now() + BK_INTERVAL;
  try {
    await bkSettings();
  } catch (e) {
    bk.error = "Não foi possível guardar a preferência.";
  }
  bkUI();
}
async function bkChoose() {
  if (typeof window.showDirectoryPicker !== "function") {
    alert(
      "Seleção de pasta indisponível neste navegador. Use o histórico local e exporte o SQLite.",
    );
    return;
  }
  try {
    const folder = await window.showDirectoryPicker({ mode: "readwrite", id: "pratinho-backup" });
    bk.folder = folder;
    bk.dirty = true;
    try {
      await bkStore("backup-folder", folder);
    } catch {
      bk.error = "Pasta autorizada apenas nesta sessão.";
    }
    await bkRun(true);
  } catch (e) {
    if (e.name !== "AbortError") {
      bk.error = "Não foi possível selecionar a pasta: " + e.message;
      bkUI();
    }
  }
}
async function bkAuthorize() {
  try {
    if (!bk.folder) return;
    const p = await bk.folder.requestPermission({ mode: "readwrite" });
    if (p !== "granted") throw Error("Permissão não concedida");
    await bkRun(true);
  } catch (e) {
    bk.error = e.message;
    bkUI();
  }
}
async function bkUnlink() {
  if (!confirm("Desvincular a pasta? Os arquivos existentes serão mantidos.")) return;
  bk.folder = null;
  bk.lastExternal = 0;
  try {
    await bkStore("backup-folder", null);
    await bkSettings();
  } catch (e) {
    bk.error = "Não foi possível salvar a configuração.";
  }
  bkUI();
}
function bkValidate(bytes) {
  const test = new SQL.Database(bytes);
  try {
    if (test.exec("PRAGMA integrity_check")[0]?.values[0]?.[0] !== "ok")
      throw Error("Banco com falha de integridade");
    test.exec("SELECT id,name,kind,ingredients,steps FROM recipes");
    test.exec("SELECT day,slot,recipe FROM menu");
    test.exec("SELECT week,item FROM checked");
  } finally {
    test.close();
  }
}
async function bkWrite(folder, name, bytes) {
  const h = await folder.getFileHandle(name, { create: true }),
    w = await h.createWritable();
  try {
    await w.write(bytes);
    await w.close();
  } catch (e) {
    try {
      await w.abort();
    } catch {}
    throw e;
  }
}
async function bkRun(force = false, reason = "Automático") {
  if (!db || bk.busy) return false;
  if (!force && !bk.dirty) {
    bk.next = Date.now() + BK_INTERVAL;
    bkUI();
    return true;
  }
  bk.busy = true;
  bk.dirty = false;
  bkUI();
  let localOK = false,
    externalOK = false;
  const errors = [];
  try {
    const bytes = db.export();
    bkValidate(bytes);
    const time = Date.now(),
      id =
        new Date(time).toISOString().replace(/[:.]/g, "-") +
        "-" +
        Math.random().toString(36).slice(2, 8);
    const entry = {
      id,
      time,
      reason: force && reason === "Automático" ? "Manual" : reason,
      bytes: await encryptBlob(bytes, historyContext(id)),
    };
    const history = [entry, ...bk.history].slice(0, 30);
    try {
      await bkStore("backup-history", history);
      bk.history = history;
      bk.last = time;
      localOK = true;
    } catch (e) {
      errors.push("Histórico local: " + e.message);
    }
    if (bk.folder) {
      try {
        const folder = bk.folder;
        if ((await folder.queryPermission({ mode: "readwrite" })) !== "granted")
          throw Error("Autorize novamente o acesso à pasta");
        const hist = await folder.getDirectoryHandle("historico", { create: true });
        const file = await packBackupFile(bytes);
        await bkWrite(hist, "pratinho_backup_" + id + ".pratinho", file);
        await bkWrite(folder, "pratinho_atual.pratinho", file);
        bk.lastExternal = time;
        externalOK = true;
        const names = [];
        for await (const [name, h] of hist.entries())
          if (
            h.kind === "file" &&
            /^pratinho_backup_\d{4}-\d{2}-\d{2}T[\d-]+Z-[a-z0-9]+\.pratinho$/.test(name)
          )
            names.push(name);
        names.sort().reverse();
        for (const name of names.slice(30)) await hist.removeEntry(name);
        bk.legacyFiles = (await bkLegacyFiles(folder, hist)).length;
        await bkSettings();
      } catch (e) {
        errors.push("Pasta externa: " + e.message);
      }
    }
    if (!localOK || (bk.folder && !externalOK)) bk.dirty = true;
    bk.error = errors.join(" · ") || "Backup concluído com sucesso.";
    return localOK || externalOK;
  } catch (e) {
    bk.dirty = true;
    bk.error = "Falha no backup: " + e.message;
    return false;
  } finally {
    bk.busy = false;
    bk.next = Date.now() + BK_INTERVAL;
    bkUI();
  }
}
/**
 * Backups SEM criptografia que versões anteriores gravaram na pasta externa (nomes exatos que o
 * app usava). Devolve [[pasta, nome], ...]. O app não os apaga sozinho: a pessoa decide.
 */
async function bkLegacyFiles(folder, hist) {
  const found = [];
  for await (const [name, h] of folder.entries())
    if (h.kind === "file" && name === "pratinho_atual.sqlite") found.push([folder, name]);
  for await (const [name, h] of hist.entries())
    if (
      h.kind === "file" &&
      /^pratinho_backup_\d{4}-\d{2}-\d{2}T[\d-]+Z-[a-z0-9]+\.sqlite$/.test(name)
    )
      found.push([hist, name]);
  return found;
}

async function bkPurgeLegacy() {
  try {
    const folder = bk.folder;
    if ((await folder.requestPermission({ mode: "readwrite" })) !== "granted")
      throw Error("Permissão não concedida");
    const hist = await folder.getDirectoryHandle("historico", { create: true });
    const files = await bkLegacyFiles(folder, hist);
    if (
      !files.length ||
      !confirm(
        `Apagar ${files.length} backup(s) antigo(s) sem criptografia da pasta "${folder.name}"? Os backups .pratinho (criptografados) são mantidos.`,
      )
    )
      return;
    for (const [dir, name] of files) await dir.removeEntry(name);
    bk.legacyFiles = 0;
    bk.error = "Backups antigos sem criptografia apagados.";
  } catch (e) {
    bk.error = "Não foi possível apagar os backups antigos: " + e.message;
  }
  bkUI();
}

const historyContext = (id) => "pratinho-history|" + id;

/** Bytes do SQLite de uma entrada do histórico (as anteriores à criptografia vêm abertas). */
async function historyBytes(h) {
  return isEncrypted(h.bytes) ? decryptBlob(h.bytes, historyContext(h.id)) : h.bytes;
}

/** Migração: criptografa entradas do histórico gravadas antes da criptografia existir. */
async function bkEncryptHistory() {
  if (!idbWritable) return; // IndexedDB não respondeu: não mexe nele nesta sessão
  const history = await withTimeout(bkStore("backup-history"), 5000);
  if (!Array.isArray(history) || history.every((h) => isEncrypted(h.bytes))) return;
  for (const h of history)
    if (!isEncrypted(h.bytes)) h.bytes = await encryptBlob(h.bytes, historyContext(h.id));
  await bkStore("backup-history", history);
}

function bkHistory() {
  show(
    `<h2 class="text-xl font-bold mb-3">Histórico de backups</h2>${bk.history.map((h) => `<div class="bk-row"><div class="bk-grow"><strong>${esc(bkDate(h.time))}</strong><small>${esc(h.reason)}</small></div><button class="ios-secondary" onclick="bkRestore('${h.id}')">Restaurar</button></div>`).join("") || "<p>Nenhuma cópia local disponível.</p>"}<button class="ios-secondary" onclick="closeModal()">Fechar</button>`,
  );
}
async function bkBefore(reason) {
  if (bk.busy) {
    alert("Um backup está em andamento. Tente novamente após concluir.");
    return false;
  }
  if (await bkRun(true, reason)) return true;
  alert("Não foi possível criar uma cópia de segurança. Exporte o banco antes de prosseguir.");
  return false;
}
async function bkRestore(id) {
  const h = bk.history.find((x) => x.id === id);
  if (!h || !confirm("Restaurar esta versão? Uma cópia dos dados atuais será criada antes."))
    return;
  let candidate;
  try {
    candidate = new SQL.Database(await historyBytes(h));
    validateBackupDb(candidate);
    if (!(await bkBefore("Antes de restaurar"))) return;
    db.close();
    db = candidate;
    candidate = null;
    ensureExtras();
    save();
    closeModal();
    render();
  } catch (e) {
    alert("Falha na restauração: " + e.message);
  } finally {
    candidate?.close();
  }
}

const RECIPE_KINDS = ["Café da manhã", "Lanche da tarde", "Refeição principal"];

/**
 * Valida um banco vindo de fora do banco atual (arquivo importado ou histórico) antes de usá-lo.
 *
 * Os ids de receita e os dias entram sem escape em atributos onclick (ex.: detail(${r.id})),
 * então PRECISAM ser inteiros: um .sqlite montado com ids em texto injetaria código na página.
 * Gatilhos são recusados porque poderiam alterar os dados depois da validação.
 */
function validateBackupDb(candidate) {
  const all = (sql) => candidate.exec(sql)[0]?.values || [];
  const isText = (v) => typeof v === "string" && v.trim() !== "";

  if (all("PRAGMA integrity_check")[0]?.[0] !== "ok") throw Error("Banco com falha de integridade");
  if (all("SELECT name FROM sqlite_master WHERE type IN ('trigger','view')").length)
    throw Error("Banco contém gatilhos ou visões");

  // recipes.id precisa ser INTEGER PRIMARY KEY (alias do rowid): o SQLite só aceita inteiros nele.
  const cols = all("PRAGMA table_info(recipes)"); // [cid, name, type, notnull, default, pk]
  const pk = cols.filter((c) => c[5] > 0);
  if (pk.length !== 1 || pk[0][1] !== "id" || String(pk[0][2]).toUpperCase() !== "INTEGER")
    throw Error("Tabela de receitas inválida");

  const rr = all("SELECT id,name,kind,ingredients,steps FROM recipes");
  const ids = new Set();
  for (const [id, name, kind, ingredients, steps] of rr) {
    if (!Number.isInteger(id) || !isText(name) || !RECIPE_KINDS.includes(kind) || !isText(steps))
      throw Error("Receitas inválidas");
    let x;
    try {
      x = JSON.parse(ingredients);
    } catch {
      throw Error("Ingredientes inválidos");
    }
    if (
      !Array.isArray(x) ||
      x.some(
        (i) =>
          !i ||
          !isText(i.name) ||
          !isText(i.unit) ||
          !isText(i.category) ||
          !Number.isFinite(i.qty) ||
          i.qty <= 0,
      )
    )
      throw Error("Ingredientes inválidos");
    ids.add(id);
  }

  const mm = all("SELECT day,slot,recipe FROM menu");
  if (
    mm.length !== 120 ||
    new Set(mm.map((r) => r[0] + "|" + r[1])).size !== 120 ||
    mm.some(
      ([d, slot, recipeId]) =>
        !Number.isInteger(d) || d < 1 || d > 30 || !slots.includes(slot) || !ids.has(recipeId),
    )
  )
    throw Error("Cardápio inválido");

  all("SELECT week,item FROM checked");
}

function renderBackup(a) {
  a.innerHTML = `<div id="backupView" class="bk-view">${bkMarkup()}</div>`;
}

/**
 * Exporta um backup criptografado (.pratinho), que abre com a senha ou o código de recuperação.
 * No celular usa o menu de compartilhar (salvar em Arquivos, enviar por e-mail…), porque no
 * iPhone o app instalado não tem uma pasta de downloads acessível. Nos demais casos, baixa.
 */
async function downloadDB() {
  const bytes = await packBackupFile(db.export());
  const name = "pratinho-backup-" + new Date().toISOString().slice(0, 10) + ".pratinho";
  const file = new File([bytes], name, { type: "application/octet-stream" });
  if (bkCanShare(file)) {
    const result = await bkShare(file);
    if (result === "shared" || result === "canceled") return;
    if (result === "needs-tap") return bkShareAsk(file);
  }
  bkDownload(file);
}
/** Só em telas de toque: no computador, baixar o arquivo é o esperado. */
function bkCanShare(file) {
  return (
    matchMedia("(pointer: coarse)").matches &&
    typeof navigator.share === "function" &&
    !!navigator.canShare?.({ files: [file] })
  );
}
async function bkShare(file) {
  try {
    await navigator.share({ files: [file], title: "Backup do Pratinho" });
    return "shared";
  } catch (e) {
    if (e.name === "AbortError") return "canceled";
    // O Safari exige um toque recente; a criptografia pode ter demorado demais.
    if (e.name === "NotAllowedError") return "needs-tap";
    return "failed";
  }
}
/** Segundo toque para compartilhar, ou baixar se não der. */
function bkShareAsk(file) {
  show(
    `<h2 class="font-bold text-xl mb-3">Backup pronto</h2><p class="mb-3">${esc(file.name)}</p><button class="${btn}" type="button" id="shareNow">Compartilhar</button> <button class="${light}" type="button" id="shareDownload">Baixar</button>`,
  );
  $("shareNow").onclick = async () => {
    const result = await bkShare(file);
    closeModal();
    if (result === "failed" || result === "needs-tap") bkDownload(file);
  };
  $("shareDownload").onclick = () => {
    closeModal();
    bkDownload(file);
  };
}
function bkDownload(file) {
  const u = URL.createObjectURL(file),
    a = document.createElement("a");
  a.href = u;
  a.download = file.name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(u), 1000);
}

async function resetDB() {
  if (confirm("Apagar alterações e restaurar receitas originais?")) {
    if (!(await bkBefore("Antes de restaurar originais"))) return;
    db.close();
    db = new SQL.Database(from64(SEED));
    ensureExtras();
    save();
    render();
  }
}

/**
 * Pede a senha (ou o código de recuperação) de um backup feito com outra senha.
 * Resolve com o texto digitado, ou null se a pessoa cancelar.
 */
function askBackupSecret(error) {
  return new Promise((resolve) => {
    show(
      `<h2 class="font-bold text-xl mb-3">Backup protegido</h2><form id="secretForm"><p class="mb-3">Este backup foi criado com outra senha. Digite a senha ou o código de recuperação daquela época.</p><label>Senha ou código de recuperação<input id="secretInput" type="password" class="${field}" autocomplete="off" required></label><p id="err" class="text-red-700 mb-2" role="alert">${esc(error)}</p><button class="${btn}" type="submit">Abrir backup</button> <button class="${light}" type="button" id="secretCancel">Cancelar</button></form>`,
    );
    const m = $("modal");
    let finished = false;
    const done = (value) => {
      if (finished) return;
      finished = true;
      m.close();
      resolve(value);
    };
    $("secretForm").onsubmit = (ev) => {
      ev.preventDefault();
      done($("secretInput").value);
    };
    $("secretCancel").onclick = () => done(null);
    m.addEventListener("close", () => done(null), { once: true });
    $("secretInput").focus();
  });
}

/** Importa um backup (.pratinho ou .sqlite) escolhido no <input id="restore">, validando antes. */
async function importBackupFile(e) {
  let f = e.target.files[0];
  if (!f) return;
  let candidate;
  try {
    const bytes = await openBackupFile(new Uint8Array(await f.arrayBuffer()), askBackupSecret);
    if (!bytes) return;
    candidate = new SQL.Database(bytes);
    validateBackupDb(candidate);
    if (confirm("Substituir banco atual pelo backup?")) {
      if (!(await bkBefore("Antes de importar backup"))) return;
      db.close();
      db = candidate;
      candidate = null;
      ensureExtras();
      save();
      render();
    }
  } catch (e) {
    alert("Backup inválido: " + e.message);
  } finally {
    candidate?.close();
    e.target.value = "";
  }
}
