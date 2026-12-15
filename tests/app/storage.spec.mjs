// Gravação no IndexedDB + cópia no localStorage: a cópia válida mais nova sempre vence.
import { test, expect, open, recipeName, setRecipeName } from "../fixtures.mjs";

test("cópias no IndexedDB e no localStorage", async ({ page, context, appUrl }) => {
  await open(page, appUrl);
  await setRecipeName(page, "A");
  await open(page, appUrl);
  expect(await recipeName(page), "alteração persiste após recarregar").toBe("A");

  await test.step("localStorage falha: carrega a versão nova do IndexedDB", async () => {
    await page.evaluate(() => {
      Storage.prototype.setItem = () => {
        throw new Error("QuotaExceeded");
      };
    });
    await setRecipeName(page, "B");
    await open(page, appUrl);
    expect(await recipeName(page)).toBe("B");
  });

  await test.step("IndexedDB falha: carrega a versão nova do localStorage", async () => {
    await page.evaluate(() => {
      window.idbWrite = () => Promise.reject(new Error("falha"));
    });
    await setRecipeName(page, "C");
    await open(page, appUrl);
    expect(await recipeName(page)).toBe("C");
    await setRecipeName(page, "D"); // as duas cópias com D
  });

  await test.step("IndexedDB trava e não há localStorage: não grava por cima", async () => {
    await page.evaluate(() => localStorage.clear());
    const hung = await context.newPage();
    await hung.addInitScript(() => {
      indexedDB.open = () => ({}); // nunca responde
    });
    await open(hung, appUrl);
    expect(await hung.evaluate(() => idbWritable), "sessão travada não grava no IndexedDB").toBe(
      false,
    );
    await setRecipeName(hung, "E-sem-persistir");
    await hung.evaluate(() => localStorage.clear());
    await hung.close();
    await open(page, appUrl);
    expect(await recipeName(page), "dados do IndexedDB voltam ao reabrir").toBe("D");
  });

  await test.step("cópia antiga com a data adulterada é rejeitada", async () => {
    await setRecipeName(page, "X");
    const old = await page.evaluate(() => localStorage.getItem("pratinho-db-v1"));
    await setRecipeName(page, "F");
    await page.evaluate((o) => {
      localStorage.setItem("pratinho-db-v1", o);
      localStorage.setItem("pratinho-db-v1-saved-at", String(Date.now() + 1e6));
    }, old);
    await open(page, appUrl);
    expect(await recipeName(page)).toBe("F");
    await setRecipeName(page, "F");
    const dates = await page.evaluate(async () => ({
      ls: Number(localStorage.getItem("pratinho-db-v1-saved-at")),
      idb: (await idbRead()).savedAt,
    }));
    expect(dates.ls, "após salvar, as duas cópias têm a mesma data").toBe(dates.idb);
  });

  await test.step("cópia mais nova corrompida: usa a outra", async () => {
    await page.evaluate(() => {
      localStorage.setItem("pratinho-db-v1", btoa("lixo"));
      localStorage.setItem("pratinho-db-v1-saved-at", String(Date.now() + 1e6));
    });
    await open(page, appUrl);
    expect(await recipeName(page)).toBe("F");
  });
});
