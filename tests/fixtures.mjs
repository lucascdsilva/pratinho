// Base comum dos testes: endereço do app por ambiente, landing page pulada por padrão e
// falha automática se a página lançar erro de JavaScript.
import { test as base, expect } from "@playwright/test";

export { expect };

export const test = base.extend({
  /** Endereço do app no ambiente (playwright.config.mjs). */
  appUrl: ["", { option: true }],
  /** true: começa como se a pessoa já tivesse passado pela landing nesta aba. */
  skipLanding: [true, { option: true }],

  context: async ({ context, skipLanding }, use) => {
    if (skipLanding) {
      await context.addInitScript(() => {
        try {
          sessionStorage.setItem("pratinho-entered", "1");
        } catch {}
      });
    }
    await use(context);
  },

  /** Erros de JavaScript de todas as páginas do contexto; o teste falha se houver algum. */
  pageErrors: [
    async ({ context }, use) => {
      const errors = [];
      const watch = (page) => page.on("pageerror", (e) => errors.push(e.message));
      context.pages().forEach(watch);
      context.on("page", watch);
      await use(errors);
      expect(errors, "erros de JavaScript na página").toEqual([]);
    },
    { auto: true },
  ],
});

/** Abre o app e passa pela tela de senha: cria a senha na primeira vez, senão desbloqueia. */
export async function enter(page, password = "teste-1234") {
  if (await page.evaluate(() => document.documentElement.classList.contains("show-landing"))) {
    await page.click("#landingCta");
  }
  await page.waitForSelector("#loginForm");
  await expect(page.locator("#loginSub")).not.toHaveText(/Carregando/);
  if (await page.locator("#loginNew").count()) {
    await page.fill("#loginNew", password);
    await page.fill("#loginConfirm", password);
    await page.click(".login-submit");
    await page.check(".login-check input");
    await page.click(".login-submit");
  } else {
    await page.fill("#loginPass", password);
    await page.click(".login-submit");
  }
  await page.waitForFunction(
    () => typeof db !== "undefined" && db && document.querySelector("#app")?.children.length > 0,
  );
}

/** Abre o endereço do app e entra. */
export async function open(page, appUrl, password) {
  await page.goto(appUrl);
  await enter(page, password);
}

/** Nome da receita 1 (dado usado para conferir o que foi salvo). */
export const recipeName = (page) =>
  page.evaluate(() => rows("SELECT name FROM recipes WHERE id=1")[0].name);

/** Altera o nome da receita 1 e espera a gravação. */
export async function setRecipeName(page, name) {
  await page.evaluate(async (n) => {
    db.run("UPDATE recipes SET name=? WHERE id=1", [n]);
    await save();
  }, name);
}

/** Simula a página do app indo para segundo plano / voltando. */
export function setVisibility(page, state) {
  return page.evaluate((s) => {
    Object.defineProperty(document, "visibilityState", { value: s, configurable: true });
    document.dispatchEvent(new Event("visibilitychange"));
  }, state);
}
