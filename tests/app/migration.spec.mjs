// Dados de versões antigas (sem criptografia) são migrados quando a senha é criada.
import { test, expect, enter, recipeName } from "../fixtures.mjs";

test("dados sem criptografia da versão antiga são preservados e criptografados", async ({
  page,
  appUrl,
}) => {
  page.on("dialog", (d) => d.accept());
  await page.goto(appUrl);
  await page.waitForSelector("#loginNew");

  // Simula a versão antiga: banco e histórico em texto puro, nos mesmos lugares.
  await page.evaluate(async () => {
    const old = new SQL.Database(from64(SEED));
    old.run("UPDATE recipes SET name='Dados da versão antiga' WHERE id=1");
    const bytes = old.export();
    localStorage.setItem("pratinho-db-v1", toB64(bytes));
    await idbPut("sqlite", bytes);
    await idbPut("backup-history", [
      { id: "antigo-1", time: Date.now() - 60000, reason: "Manual", bytes },
    ]);
  });
  await page.reload();
  await expect(page.locator("#loginSub")).toContainText("Crie uma senha");
  await enter(page, "migracao-123");
  await expect.poll(() => recipeName(page)).toBe("Dados da versão antiga");

  const stored = await page.evaluate(async () => {
    const head = (u) => String.fromCharCode(...u.slice(0, 8));
    return {
      idb: head((await idbRead()).bytes),
      ls: atob(localStorage.getItem("pratinho-db-v1")).slice(0, 8),
      history: (await idbGet("backup-history")).map((h) => head(h.bytes)),
    };
  });
  expect(stored.idb).toBe("PRATENC1");
  expect(stored.ls).toBe("PRATENC1");
  expect(stored.history).toContain("PRATENC1");
  expect(stored.history.every((h) => h === "PRATENC1")).toBe(true);

  await page.evaluate(() => bkRestore("antigo-1"));
  await expect
    .poll(() => recipeName(page), "histórico migrado restaura")
    .toBe("Dados da versão antiga");
});
