// Cofre de chaves: só a cópia mais recente vale (a senha antiga não volta a funcionar).
import { test, expect, open } from "../fixtures.mjs";

test("troca de senha que só chegou a uma das cópias do cofre", async ({ page, appUrl }) => {
  const unlocks = async (password) => {
    await page.goto(appUrl);
    await page.waitForSelector("#loginPass");
    await page.fill("#loginPass", password);
    await page.click(".login-submit");
    await expect(page.locator("#loginError, #app > *").first()).toBeAttached();
    await page.waitForTimeout(300);
    return page.evaluate(() => !document.body.classList.contains("auth-locked"));
  };
  await open(page, appUrl, "senha-antiga-1");

  // IndexedDB indisponível nesta sessão: só o localStorage recebe o cofre novo
  await page.evaluate(async () => {
    idbWritable = false;
    await changePassword("senha-nova-22");
  });
  expect(await unlocks("senha-antiga-1"), "senha antiga recusada").toBe(false);
  expect(await unlocks("senha-nova-22")).toBe(true);

  // localStorage falhando: só o IndexedDB recebe o cofre novo
  await page.evaluate(async () => {
    Storage.prototype.setItem = () => {
      throw Error("cheio");
    };
    await changePassword("senha-tres-333");
  });
  expect(await unlocks("senha-nova-22"), "senha anterior recusada").toBe(false);
  expect(await unlocks("senha-tres-333")).toBe(true);
});
