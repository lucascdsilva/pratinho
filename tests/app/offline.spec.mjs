// Premissa "100% offline": sem rede nenhuma, o app abre, funciona e guarda os dados.
import { test, expect, open } from "../fixtures.mjs";

test.use({ offline: true });

test("funciona sem internet e não faz nenhuma requisição de rede", async ({ page, appUrl }) => {
  const network = [];
  page.context().on("request", (r) => {
    if (!/^(file|data|blob):/.test(r.url())) network.push(r.url());
  });
  page.on("dialog", (d) => d.accept());
  await open(page, appUrl);

  for (const tab of ["Hoje", "Cardápio", "Receitas", "Compras", "Orientações", "Backup"]) {
    await page.evaluate((t) => go(t), tab);
    await expect(page.locator("#app > *").first()).toBeVisible();
  }
  await page.evaluate(() => {
    go("Receitas");
    favorite(2);
  });
  await expect(page.locator(".toast5")).toHaveText("Receita favoritada");
  await page.click('button[aria-label="Tema escuro"]');
  await expect(page.locator("html")).toHaveClass(/theme-dark/);
  expect(
    await page.evaluate(() => getComputedStyle(document.querySelector("main")).maxWidth),
    "CSS local (Tailwind) aplicado",
  ).toBe("none");

  await page.reload();
  await open(page, appUrl);
  expect(await page.evaluate(() => rows("SELECT COUNT(*) n FROM favorites")[0].n)).toBe(1);
  expect(network, "requisições de rede").toEqual([]);
});
