// Landing page: primeira tela no navegador, com chamada para criar a senha ou entrar.
import { test, expect, enter } from "../fixtures.mjs";

test.use({ skipLanding: false });

const landing = (page) => page.locator("html.show-landing");
const ready = (page) =>
  page.waitForFunction(() => document.getElementById("landingCta").textContent !== "Começar");

test("primeira visita, entrar, recarregar, bloquear e voltar à landing", async ({
  page,
  context,
  appUrl,
}) => {
  await page.goto(appUrl);
  await ready(page);
  await expect(landing(page)).toHaveCount(1);
  await expect(page.locator("#loginScreen")).toBeHidden();
  await expect(page.locator("#landingCta")).toHaveText("Criar minha senha");
  await expect(page.locator("#landingTopCta")).toHaveText("Começar");

  await page.click("#landingCta");
  await expect(page.locator("#loginNew")).toBeFocused();
  await enter(page);

  await page.reload();
  await expect(page.locator("#loginPass"), "recarregar: direto para a senha").toBeVisible();
  await enter(page);
  await Promise.all([page.waitForEvent("load"), page.evaluate(() => logoutPratinho())]);
  await expect(landing(page), "bloquear: não volta para a landing").toHaveCount(0);

  const tab = await context.newPage();
  await tab.goto(appUrl);
  await ready(tab);
  await expect(landing(tab), "nova aba").toHaveCount(1);
  await expect(tab.locator("#landingCta")).toHaveText("Entrar");
  await tab.click("#landingTopCta");
  await expect(tab.locator("#loginPass")).toBeVisible();
  await tab.click(".login-about");
  await expect(landing(tab), '"Conhecer o Pratinho"').toHaveCount(1);
  await tab.reload();
  await expect(landing(tab)).toHaveCount(1);
});

test("Backup › Instalar o app mostra a orientação", async ({ page, appUrl }) => {
  await page.goto(appUrl);
  await enter(page);
  await page.evaluate(() => go("Backup"));
  await page.click("text=Instalar o app");
  await expect(page.locator("#modal [data-install]")).not.toBeEmpty();
});

test("app instalado: sem landing e sem opção de instalar", async ({ page, appUrl }) => {
  await page.addInitScript(() => {
    const mm = window.matchMedia.bind(window);
    window.matchMedia = (q) =>
      q === "(display-mode: standalone)"
        ? { matches: true, addEventListener() {}, removeEventListener() {} }
        : mm(q);
  });
  await page.goto(appUrl);
  await expect(page.locator("#loginNew")).toBeVisible();
  await expect(landing(page)).toHaveCount(0);
  await expect(page.locator(".login-about")).toHaveCount(0);
  await enter(page);
  await page.evaluate(() => go("Backup"));
  await expect(page.locator("text=Instalar o app")).toHaveCount(0);
});
