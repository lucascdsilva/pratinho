// Backup: cópias automáticas (IndexedDB + pasta externa), histórico,
// exportação/importação do arquivo .sqlite e restauração dos dados originais.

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
  return `<div class="bk-heading"><h2>Backup e segurança</h2><p>Proteja suas receitas, cardápios e compras.</p></div><section class="bk-card"><div class="bk-row"><div class="bk-icon">⟳</div><div class="bk-grow"><strong>Backup automático</strong><small>${bk.enabled ? "Ativado · a cada 5 minutos" : "Desativado"}</small></div><button class="bk-switch" role="switch" aria-label="Backup automático" aria-checked="${bk.enabled}" onclick="bkToggle()"><span></span></button></div><div class="bk-row"><span>Última cópia local</span><span>${esc(bkDate(bk.last))}</span></div><div class="bk-row"><span>Última gravação na pasta</span><span>${esc(bkDate(bk.lastExternal))}</span></div><div class="bk-row"><span>Próxima tentativa</span><span>${bk.enabled ? esc(bkDate(bk.next)) : "Pausado"}</span></div><div class="bk-row"><span>Histórico local</span><span>${bk.history.length} / 30</span></div><button class="bk-main" onclick="bkRun(true)" ${bk.busy || !bk.ready ? "disabled" : ""}>${bk.busy ? "Salvando…" : "Fazer backup agora"}</button><p class="bk-note" role="status">${esc(bk.error || "As cópias automáticas ocorrem enquanto o sistema está aberto.")}</p></section><h3 class="bk-label">PASTA DE DESTINO</h3><section class="bk-card"><div class="bk-row"><div class="bk-icon">▱</div><div class="bk-grow"><strong>${esc(bk.folder?.name || "Nenhuma pasta selecionada")}</strong><small>${bk.folder ? "Pasta externa vinculada" : "Selecione uma pasta local ou sincronizada na nuvem"}</small></div></div><button class="bk-link" onclick="bkChoose()">${bk.folder ? "Alterar pasta" : "Selecionar pasta"}</button>${bk.folder ? '<button class="bk-link" onclick="bkAuthorize()">Autorizar acesso novamente</button><button class="bk-link bk-danger" onclick="bkUnlink()">Desvincular pasta</button>' : ""}<p class="bk-note">${typeof window.showDirectoryPicker === "function" ? "Se escolher uma pasta sincronizada, o aplicativo de nuvem fará o envio." : "Este navegador não disponibiliza seleção de pasta. Use o histórico local e exportação manual."} Não há sincronização de registros entre aparelhos.</p></section><h3 class="bk-label">GERENCIAMENTO</h3><section class="bk-card"><button class="bk-link" onclick="bkHistory()">Histórico de backups <span>›</span></button><button class="bk-link" onclick="downloadDB()">Exportar banco SQLite <span>›</span></button><button class="bk-link" onclick="document.getElementById('restore').click()">Restaurar arquivo de backup <span>›</span></button><button class="bk-link bk-danger" onclick="resetDB()">Restaurar dados originais <span>›</span></button></section><p class="bk-note">O histórico local pode ser perdido se os dados do navegador forem apagados. Mantenha uma cópia externa. O login local não criptografa os backups.</p>`;
}
async function bkInit() {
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
    const entry = { id, time, reason: force && reason === "Automático" ? "Manual" : reason, bytes };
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
        await bkWrite(hist, "pratinho_backup_" + id + ".sqlite", bytes);
        await bkWrite(folder, "pratinho_atual.sqlite", bytes);
        bk.lastExternal = time;
        externalOK = true;
        const names = [];
        for await (const [name, h] of hist.entries())
          if (
            h.kind === "file" &&
            /^pratinho_backup_\d{4}-\d{2}-\d{2}T[\d-]+Z-[a-z0-9]+\.sqlite$/.test(name)
          )
            names.push(name);
        names.sort().reverse();
        for (const name of names.slice(30)) await hist.removeEntry(name);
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
  try {
    bkValidate(h.bytes);
    if (!(await bkBefore("Antes de restaurar"))) return;
    const candidate = new SQL.Database(h.bytes);
    db.close();
    db = candidate;
    ensureExtras();
    save();
    closeModal();
    render();
  } catch (e) {
    alert("Falha na restauração: " + e.message);
  }
}

function renderBackup(a) {
  a.innerHTML = `<div id="backupView" class="bk-view">${bkMarkup()}</div>`;
}

function downloadDB() {
  let u = URL.createObjectURL(new Blob([db.export()], { type: "application/vnd.sqlite3" })),
    a = document.createElement("a");
  a.href = u;
  a.download = "pratinho-backup.sqlite";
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

/** Importa um .sqlite escolhido no <input id="restore">, validando a estrutura antes. */
async function importBackupFile(e) {
  let f = e.target.files[0];
  if (!f) return;
  let candidate;
  try {
    candidate = new SQL.Database(new Uint8Array(await f.arrayBuffer()));
    let rr = candidate.exec("SELECT id,name,kind,ingredients,steps FROM recipes")[0]?.values || [];
    let mm = candidate.exec("SELECT day,slot,recipe FROM menu")[0]?.values || [];
    candidate.exec("SELECT week,item FROM checked");
    if (
      mm.length !== 120 ||
      new Set(mm.map((r) => r[0] + r[1])).size !== 120 ||
      mm.some(
        (r) =>
          r[0] < 1 ||
          r[0] > 30 ||
          !Number.isInteger(r[0]) ||
          !slots.includes(r[1]) ||
          !rr.some((x) => x[0] === r[2]),
      )
    )
      throw Error("Cardápio inválido");
    for (let r of rr) {
      let x = JSON.parse(r[3]);
      if (
        !Array.isArray(x) ||
        x.some((i) => !i.name || !i.unit || !i.category || !Number.isFinite(i.qty) || i.qty <= 0)
      )
        throw Error("Ingredientes inválidos");
    }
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
