// Versão hospedada: service worker, uso offline e atualização sem perder dados.
// Usa uma cópia de dist/ num servidor próprio, para publicar uma "versão B" no meio do teste.
import { cpSync, readFileSync, writeFileSync } from "node:fs";
import { chromium } from "@playwright/test";
import { serve } from "../../scripts/serve.mjs";
import { test, expect, enter } from "../fixtures.mjs";

test("instala, abre offline e atualiza para a versão nova", async ({ browserName }, info) => {
  const site = info.outputPath("site");
  cpSync("dist", site, { recursive: true });
  const { server, url } = await serve(site, 0);
  // perfil persistente: o mais próximo de um navegador de verdade
  const context = await chromium.launchPersistentContext(info.outputPath("perfil"), {
    acceptDownloads: true,
  });
  await context.addInitScript(() => {
    try {
      sessionStorage.setItem("pratinho-entered", "1");
    } catch {} // about:blank inicial do perfil persistente
  });
  const errors = [];
  context.on("page", (p) => p.on("pageerror", (e) => errors.push(e.message)));
  try {
    const page = await context.newPage();
    page.on("pageerror", (e) => errors.push(e.message));
    const versionA = /VERSION = "(\w+)"/.exec(readFileSync(`${site}/sw.js`, "utf8"))[1];
    const content = () => page.content();

    await test.step("primeira visita: registra o service worker e guarda os arquivos", async () => {
      await page.goto(url);
      await enter(page);
      await page.waitForFunction(() => navigator.serviceWorker.controller);
      const cache = await page.evaluate(async () => {
        const keys = await caches.keys();
        return { keys, files: (await (await caches.open(keys[0])).keys()).length };
      });
      expect(cache).toEqual({ keys: [`pratinho-${versionA}`], files: 9 });
      await expect(page.locator("#updateBanner")).toHaveCount(0);
      await page.evaluate(async () => {
        db.run("INSERT OR IGNORE INTO favorites VALUES (7)");
        await save();
      });
    });

    await test.step("sem rede: abre pelo cache, desbloqueia e salva", async () => {
      await context.setOffline(true);
      await page.reload();
      await enter(page);
      expect(
        await page.evaluate(() => rows("SELECT COUNT(*) n FROM favorites WHERE recipe=7")[0].n),
      ).toBe(1);
      await page.evaluate(async () => {
        db.run("INSERT OR IGNORE INTO favorites VALUES (8)");
        await save();
      });
      await page.goto(url + "index.html?origem=atalho");
      await expect(page.locator("#loginForm")).toBeAttached();
      await page.goto(url + "pagina-inexistente");
      await expect(page.locator("#loginForm"), "navegação desconhecida cai no app").toBeAttached();
      await context.setOffline(false);
    });

    await test.step("versão nova publicada: avisa e espera a confirmação", async () => {
      writeFileSync(
        `${site}/index.html`,
        readFileSync(`${site}/index.html`, "utf8").replace("</body>", "<!-- build-B --></body>"),
      );
      writeFileSync(
        `${site}/sw.js`,
        readFileSync(`${site}/sw.js`, "utf8").replace(versionA, "buildB000000"),
      );
      await page.goto(url);
      await enter(page);
      await page.evaluate(async () => (await navigator.serviceWorker.getRegistration()).update());
      await expect(page.locator("#updateBanner")).toBeVisible();
      expect(await content()).not.toContain("build-B");
      await page.click(".update-later");
      await expect(page.locator("#updateBanner"), '"Depois" fecha o aviso').toHaveCount(0);
      await page.reload();
      await expect(page.locator("#updateBanner"), "reabrir oferece de novo").toBeVisible();
      expect(await content()).not.toContain("build-B");
    });

    await test.step('"Atualizar": recarrega na versão nova, sem perder dados', async () => {
      await Promise.all([page.waitForEvent("load"), page.click(".update-now")]);
      await page.waitForFunction(() => navigator.serviceWorker.controller);
      expect(await content()).toContain("build-B");
      expect(await page.evaluate(() => caches.keys())).toEqual(["pratinho-buildB000000"]);
      await enter(page);
      expect(
        await page.evaluate(
          () => rows("SELECT COUNT(*) n FROM favorites WHERE recipe IN (7,8)")[0].n,
        ),
      ).toBe(2);
      await expect(page.locator("#updateBanner")).toHaveCount(0);
    });
    expect(errors).toEqual([]);
  } finally {
    await context.close();
    server.close();
  }
});

test("arquivo único não registra service worker", async ({ page }) => {
  await page.goto(new URL("../../dist/pratinho.html", import.meta.url).href);
  await page.waitForSelector("#loginForm");
  expect(await page.evaluate(() => PWA_ENABLED)).toBe(false);
});
