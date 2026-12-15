// Senha, código de recuperação, criptografia dos dados e backups .pratinho.
import { readFileSync } from "node:fs";
import { test, expect, enter, recipeName } from "../fixtures.mjs";

const sub = (page) => page.locator("#loginSub");
const error = (page) => page.locator("#loginError");
const appOpen = (page) =>
  page.evaluate(
    () =>
      !document.body.classList.contains("auth-locked") &&
      document.querySelector("#app").children.length > 0,
  );
const dialogs = (page) => {
  const list = [];
  page.on("dialog", (d) => {
    list.push(d.message());
    d.accept();
  });
  return list;
};
const gotoLogin = async (page, appUrl) => {
  await page.goto(appUrl);
  await page.waitForSelector("#loginForm");
  await expect(sub(page)).not.toHaveText(/Carregando/);
};
/** Cabeçalho (8 bytes) de cada cópia guardada no navegador. */
const storedHeaders = (page) =>
  page.evaluate(async () => {
    const head = (u) => (u ? String.fromCharCode(...u.slice(0, 8)) : null);
    const idb = await idbRead();
    const history = (await idbGet("backup-history")) || [];
    return {
      idb: head(idb?.bytes),
      ls: atob(localStorage.getItem("pratinho-db-v1") || "").slice(0, 8),
      history: history.map((h) => head(h.bytes)),
      vault: !!(await idbGet("vault")) && !!localStorage.getItem("pratinho-vault"),
    };
  });

test("senha, recuperação, criptografia e backups", async ({ page, browser, appUrl }, info) => {
  const shown = dialogs(page);
  let code;

  await test.step("primeira vez: cria a senha e mostra o código de recuperação", async () => {
    await gotoLogin(page, appUrl);
    await expect(sub(page)).toContainText("Crie uma senha");
    await page.fill("#loginNew", "curta");
    await page.fill("#loginConfirm", "curta");
    await page.click(".login-submit");
    await expect(error(page)).toContainText("8 caracteres");
    await page.fill("#loginNew", "senha-forte-1");
    await page.fill("#loginConfirm", "outra-coisa");
    await page.click(".login-submit");
    await expect(error(page)).toContainText("não conferem");
    await page.fill("#loginConfirm", "senha-forte-1");
    await page.click(".login-submit");
    code = await page.locator("#recoveryCode").textContent();
    expect(code).toMatch(/^([A-Z2-9]{4}-){5}[A-Z2-9]{4}$/);
    await page.click(".login-submit");
    expect(await appOpen(page), "exige confirmar que guardou o código").toBe(false);
    await page.check(".login-check input");
    await page.click(".login-submit");
    await expect.poll(() => appOpen(page)).toBe(true);
  });

  await test.step("dados e histórico ficam criptografados no navegador", async () => {
    await page.evaluate(async () => {
      db.run("UPDATE recipes SET name='Receita secreta' WHERE id=1");
      await save();
      await bkRun(true);
    });
    const stored = await storedHeaders(page);
    expect(stored.idb).toBe("PRATENC1");
    expect(stored.ls).toBe("PRATENC1");
    expect(stored.history.length).toBeGreaterThan(0);
    expect(stored.history.every((h) => h === "PRATENC1")).toBe(true);
    expect(stored.vault).toBe(true);
    const leak = await page.evaluate(() => {
      const all = JSON.stringify(Object.entries(localStorage));
      return all.includes("Receita secreta") || all.includes("SQLite format");
    });
    expect(leak, "localStorage com dados legíveis").toBe(false);
  });

  await test.step("desbloqueio: sem a senha não há dados", async () => {
    await gotoLogin(page, appUrl);
    await expect(sub(page)).toContainText("Digite sua senha");
    expect(await page.evaluate(() => typeof db === "undefined" || !db)).toBe(true);
    await page.evaluate(() => document.body.classList.remove("auth-locked"));
    expect(await page.locator("#app > *").count(), "burlar a tela pelo console").toBe(0);
    await page.evaluate(() => document.body.classList.add("auth-locked"));
    await page.fill("#loginPass", "senha-errada");
    await page.click(".login-submit");
    await expect(error(page)).toHaveText("Senha incorreta.");
    await page.fill("#loginPass", "senha-forte-1");
    await page.click(".login-submit");
    await expect.poll(() => appOpen(page)).toBe(true);
    expect(await recipeName(page)).toBe("Receita secreta");
  });

  await test.step("recuperação pelo código troca a senha", async () => {
    await gotoLogin(page, appUrl);
    await page.click(".login-secondary");
    await page.fill("#loginCode", "AAAA-BBBB-CCCC-DDDD-EEEE-FFFF");
    await page.click(".login-submit");
    await expect(error(page)).toContainText("incorreto");
    await page.fill("#loginCode", code.toLowerCase().replace(/-/g, " ")); // minúsculo, com espaços
    await page.click(".login-submit");
    await expect(sub(page)).toContainText("nova senha");
    await page.fill("#loginNew", "nova-senha-2");
    await page.fill("#loginConfirm", "nova-senha-2");
    await page.click(".login-submit");
    await expect.poll(() => appOpen(page)).toBe(true);
    expect(await recipeName(page)).toBe("Receita secreta");
    await gotoLogin(page, appUrl);
    await page.fill("#loginPass", "senha-forte-1");
    await page.click(".login-submit");
    await expect(error(page), "senha antiga deixa de funcionar").toHaveText("Senha incorreta.");
    await page.fill("#loginPass", "nova-senha-2");
    await page.click(".login-submit");
    await expect.poll(() => appOpen(page)).toBe(true);
  });

  await test.step("Backup: alterar senha exige a atual; novo código substitui o anterior", async () => {
    await page.evaluate(() => {
      go("Backup");
      securityChangePassword();
    });
    await page.fill("#secCurrent", "errada-123");
    await page.fill("#secNew", "terceira-3");
    await page.fill("#secConfirm", "terceira-3");
    await page.click("#securityForm [type=submit]");
    await expect(page.locator("#err")).toContainText("incorreta");
    await page.fill("#secCurrent", "nova-senha-2");
    await page.click("#securityForm [type=submit]");
    await expect.poll(() => page.evaluate(() => $("modal").open)).toBe(false);
    await page.evaluate(() => securityNewRecoveryCode());
    await page.fill("#secCurrent", "terceira-3");
    await page.click("#securityForm [type=submit]");
    const code2 = await page.locator("#recoveryCode").textContent();
    expect(code2).not.toBe(code);
    code = code2;
    await page.evaluate(() => closeModal());
  });

  const file = info.outputPath("backup.pratinho");
  await test.step("exportar gera .pratinho criptografado e importa no mesmo navegador", async () => {
    const [download] = await Promise.all([
      page.waitForEvent("download"),
      page.evaluate(() => downloadDB()),
    ]);
    expect(download.suggestedFilename()).toMatch(/^pratinho-backup-\d{4}-\d\d-\d\d\.pratinho$/);
    await download.saveAs(file);
    const bytes = readFileSync(file);
    expect(bytes.subarray(0, 8).toString()).toBe("PRATFIL1");
    expect(bytes.includes("Receita secreta") || bytes.includes("SQLite format")).toBe(false);
    shown.length = 0;
    await page.setInputFiles("#restore", file);
    await expect.poll(() => shown.some((d) => d.includes("Substituir"))).toBe(true);
  });

  await test.step("em outro navegador, o backup pede a senha/código da época", async () => {
    const other = await (await browser.newContext()).newPage();
    const otherDialogs = dialogs(other);
    await other.goto(appUrl);
    await enter(other, "senha-do-outro");
    await other.setInputFiles("#restore", file);
    await expect(other.locator("#secretInput")).toBeVisible();
    await other.fill("#secretInput", "senha-errada");
    await other.click("#secretForm [type=submit]");
    await expect(other.locator("#err")).toContainText("incorreto");
    await other.fill("#secretInput", code);
    await other.click("#secretForm [type=submit]");
    await expect.poll(() => recipeName(other)).toBe("Receita secreta");

    // backups adulterados (de qualquer origem) são recusados antes de substituir os dados
    for (const [name, sql, message] of MALICIOUS_BACKUPS) {
      otherDialogs.length = 0;
      const buffer = await other.evaluate((s) => {
        const d = new SQL.Database();
        d.run(s);
        return Array.from(d.export());
      }, sql);
      await other.setInputFiles("#restore", {
        name,
        mimeType: "application/octet-stream",
        buffer: Buffer.from(buffer),
      });
      await expect.poll(() => otherDialogs.join(" | "), name).toContain(message);
      expect(await recipeName(other)).toBe("Receita secreta");
      expect(await other.evaluate(() => !!window.__pwned)).toBe(false);
    }
    await other.context().close();
  });

  await test.step("histórico restaura versão criptografada; Bloquear volta à senha", async () => {
    const id = await page.evaluate(() => bk.history[bk.history.length - 1].id);
    shown.length = 0;
    await page.evaluate((i) => bkRestore(i), id);
    await expect.poll(() => shown.some((d) => d.includes("Restaurar"))).toBe(true);
    expect(shown.some((d) => d.includes("Falha"))).toBe(false);
    await Promise.all([page.waitForEvent("load"), page.evaluate(() => logoutPratinho())]);
    await page.waitForSelector("#loginForm");
    await expect(sub(page)).toContainText("Digite sua senha");
  });
});

/** Arquivos .sqlite montados para atacar a importação: [nome, SQL, mensagem esperada]. */
const MALICIOUS_BACKUPS = [
  [
    "script.sqlite",
    `CREATE TABLE recipes(id TEXT PRIMARY KEY, name TEXT, kind TEXT, ingredients TEXT, steps TEXT);
     INSERT INTO recipes VALUES ('1);window.__pwned=1;(', '<img src=x onerror="window.__pwned=1">', 'Almoço', '[]', 'x');
     CREATE TABLE menu(day INTEGER, slot TEXT, recipe INTEGER);`,
    "Tabela de receitas inválida",
  ],
  [
    "gatilho.sqlite",
    `CREATE TABLE recipes(id INTEGER PRIMARY KEY, name TEXT, kind TEXT, ingredients TEXT, steps TEXT);
     CREATE TABLE menu(day INTEGER, slot TEXT, recipe INTEGER);
     CREATE TRIGGER t AFTER INSERT ON menu BEGIN DELETE FROM recipes; END;`,
    "gatilhos ou visões",
  ],
];
