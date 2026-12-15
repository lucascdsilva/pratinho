// Instalação como app: requisitos do navegador e orientação de acordo com o aparelho.
import { chromium } from "@playwright/test";
import { test, expect } from "../fixtures.mjs";

test.use({ skipLanding: false });

const UA = {
  iphone:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1",
  ipad: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Safari/605.1.15",
  whatsapp:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 WhatsApp/2.25.10",
  android:
    "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36",
};

test("Chromium considera o site instalável", async ({ appUrl }, info) => {
  // perfil persistente: em janela anônima o Chromium nunca oferece instalação
  const context = await chromium.launchPersistentContext(info.outputPath("perfil"));
  try {
    const page = await context.newPage();
    await page.goto(appUrl);
    await page.waitForFunction(() => navigator.serviceWorker.controller);
    const cdp = await context.newCDPSession(page);
    const { installabilityErrors } = await cdp.send("Page.getInstallabilityErrors");
    expect(installabilityErrors.map((e) => e.errorId)).toEqual([]);
    const manifest = await cdp.send("Page.getAppManifest");
    expect(manifest.errors).toEqual([]);
  } finally {
    await context.close();
  }
});

for (const [device, options, expected] of [
  [
    "iPhone (Safari)",
    { userAgent: UA.iphone, isMobile: true, hasTouch: true },
    /Adicionar à Tela de Início/,
  ],
  [
    "iPad (se apresenta como Mac)",
    { userAgent: UA.ipad, isMobile: true, hasTouch: true, ipad: true },
    /Adicionar à Tela de Início/,
  ],
  [
    "link aberto no WhatsApp",
    { userAgent: UA.whatsapp, isMobile: true, hasTouch: true },
    /Abrir no Safari/,
  ],
  [
    "Android sem aviso do navegador",
    { userAgent: UA.android, isMobile: true, hasTouch: true },
    /Instalar app/,
  ],
  ["computador", {}, /Chrome ou Edge/],
]) {
  test(`orientação de instalação: ${device}`, async ({ browser, appUrl }) => {
    const { ipad, ...contextOptions } = options;
    const context = await browser.newContext(contextOptions);
    // iPad real informa 5 pontos de toque; a emulação do Chromium informa 1
    if (ipad)
      await context.addInitScript(() =>
        Object.defineProperty(Navigator.prototype, "maxTouchPoints", { get: () => 5 }),
      );
    const page = await context.newPage();
    await page.goto(appUrl);
    await expect(page.locator("#landing [data-install]")).toHaveText(expected);
    await context.close();
  });
}

test("Chrome/Edge: botão abre o diálogo de instalação do navegador", async ({ page, appUrl }) => {
  await page.goto(appUrl);
  await page.evaluate(() => {
    const event = new Event("beforeinstallprompt", { cancelable: true });
    event.prompt = async () => (window.__prompted = true);
    event.userChoice = Promise.resolve({ outcome: "accepted" });
    dispatchEvent(event);
  });
  await page.click("[data-install-now]");
  await expect.poll(() => page.evaluate(() => window.__prompted)).toBe(true);
  await expect(page.locator("[data-install-now]"), "uso único").toHaveCount(0);
});

test("arquivo único: indica o endereço do site", async ({ page }) => {
  await page.goto(new URL("../../dist/pratinho.html", import.meta.url).href);
  await expect(page.locator("#landing [data-install]")).toContainText(
    "lucascdsilva.github.io/pratinho",
  );
});
