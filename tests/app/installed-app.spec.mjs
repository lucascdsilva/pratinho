// Recursos de app instalado: bloqueio por inatividade, armazenamento persistente e
// exportar backup pelo menu de compartilhar.
import { test, expect, open, setVisibility } from "../fixtures.mjs";

const MIN = 60_000;
const locked = (page) => page.evaluate(() => !document.getElementById("loginScreen").hidden);

test.describe("bloqueio automático", () => {
  test("bloqueia após 5 min sem uso, salvando antes", async ({ page, appUrl }) => {
    await page.clock.install();
    await open(page, appUrl);
    await page.clock.fastForward(4 * MIN);
    expect(await locked(page), "4 min parado").toBe(false);
    await page.mouse.click(700, 300);
    await page.clock.fastForward(4 * MIN);
    expect(await locked(page), "toque reinicia a contagem").toBe(false);
    await page.evaluate(() => {
      db.run("INSERT OR IGNORE INTO favorites VALUES (11)");
      save(); // sem esperar: o bloqueio tem que esperar a gravação
    });
    await Promise.all([page.waitForEvent("load"), page.clock.fastForward(1.5 * MIN)]);
    expect(await locked(page)).toBe(true);
    await expect(page.locator("#loginPass")).toBeVisible();
    await open(page, appUrl);
    expect(
      await page.evaluate(() => rows("SELECT COUNT(*) n FROM favorites WHERE recipe=11")[0].n),
    ).toBe(1);
  });

  test('"Nunca" desliga e a preferência fica guardada', async ({ page, appUrl }) => {
    await page.clock.install();
    await open(page, appUrl);
    await page.evaluate(() => go("Backup"));
    await page.selectOption("#idleLock", "0");
    await page.clock.fastForward(120 * MIN);
    expect(await locked(page)).toBe(false);
    await page.reload();
    await open(page, appUrl);
    await page.evaluate(() => go("Backup"));
    await expect(page.locator("#idleLock")).toHaveValue("0");
  });

  test("tempo em segundo plano conta, mas sair da tela não bloqueia sozinho", async ({
    page,
    appUrl,
  }) => {
    await page.clock.install();
    await open(page, appUrl);
    await setVisibility(page, "hidden");
    await page.clock.fastForward(30_000);
    await setVisibility(page, "visible");
    expect(await locked(page), "30 s fora da tela").toBe(false);

    await page.evaluate(() => go("Backup"));
    await page.selectOption("#idleLock", "1");
    await setVisibility(page, "hidden");
    expect(await locked(page), "ao sair da tela").toBe(false);
    const now = await page.evaluate(() => Date.now());
    await page.clock.pauseAt(now + 1000); // só a volta para a tela pode bloquear
    await page.clock.setSystemTime(now + 3 * MIN);
    await Promise.all([page.waitForEvent("load"), setVisibility(page, "visible")]);
    expect(await locked(page), "volta após 3 min com limite de 1 min").toBe(true);
  });

  test("não conta na tela de senha", async ({ page, appUrl }) => {
    await page.clock.install();
    await page.goto(appUrl);
    await page.waitForSelector("#loginForm");
    await page.clock.fastForward(30 * MIN);
    expect(await page.evaluate(() => idleTimer === null)).toBe(true);
  });
});

test("Backup mostra se o armazenamento é persistente", async ({ page, appUrl }) => {
  await open(page, appUrl);
  await page.evaluate(() => go("Backup"));
  await page.waitForFunction(() => bk.persisted !== undefined);
  await expect(page.locator(".bk-row", { hasText: "Armazenamento" })).toHaveText(
    /Protegido|Pode ser apagado|Sem suporte/,
  );
});

test.describe("exportar backup", () => {
  /** Simula navigator.share; `touch` = tela de toque. */
  const fakeShare = (touch) => {
    window.__shared = [];
    window.__mode = "ok";
    if (touch) {
      const mm = window.matchMedia.bind(window);
      window.matchMedia = (q) =>
        q === "(pointer: coarse)"
          ? { matches: true, addEventListener() {}, removeEventListener() {} }
          : mm(q);
    }
    navigator.canShare = () => true;
    navigator.share = async (data) => {
      const mode = window.__mode;
      if (mode === "abort") throw new DOMException("cancelado", "AbortError");
      if (mode === "notallowed") {
        window.__mode = "ok";
        throw new DOMException("sem toque", "NotAllowedError");
      }
      if (mode === "error") throw new DOMException("falhou", "DataError");
      window.__shared.push(data.files[0].name);
    };
  };
  const exportWith = (page, mode) =>
    page.evaluate((m) => {
      window.__mode = m;
      return downloadDB();
    }, mode);

  test("celular: usa o menu de compartilhar", async ({ page, appUrl }) => {
    await page.context().addInitScript(fakeShare, true);
    const downloads = [];
    page.on("download", (d) => downloads.push(d.suggestedFilename()));
    await open(page, appUrl);

    await exportWith(page, "ok");
    expect(await page.evaluate(() => window.__shared)).toEqual([
      expect.stringMatching(/^pratinho-backup-\d{4}-\d\d-\d\d\.pratinho$/),
    ]);
    await exportWith(page, "abort");
    await exportWith(page, "notallowed");
    await expect(page.locator("#shareNow"), "sem toque recente: pede outro toque").toBeVisible();
    await page.click("#shareNow");
    await expect.poll(() => page.evaluate(() => window.__shared.length)).toBe(2);
    expect(await page.evaluate(() => $("modal").open)).toBe(false);
    expect(downloads, "cancelar ou compartilhar não baixa").toEqual([]);
    await exportWith(page, "error");
    await expect.poll(() => downloads.length, "erro: baixa o arquivo").toBe(1);
  });

  test("computador: baixa direto", async ({ page, appUrl }) => {
    await page.context().addInitScript(fakeShare, false);
    await open(page, appUrl);
    const [download] = await Promise.all([page.waitForEvent("download"), exportWith(page, "ok")]);
    expect(download.suggestedFilename()).toMatch(/\.pratinho$/);
    expect(await page.evaluate(() => window.__shared)).toEqual([]);
  });
});
