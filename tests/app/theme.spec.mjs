// Tema claro por padrão; "Auto" e "Escuro" só quando escolhidos.
import { test, expect } from "../fixtures.mjs";

test.use({ colorScheme: "dark" }); // aparelho no modo escuro

for (const [saved, dark] of [
  [null, false],
  ["auto", true],
  ["dark", true],
  ["light", false],
]) {
  test(`aparelho escuro, preferência ${saved ?? "(nenhuma)"} → ${dark ? "escuro" : "claro"}`, async ({
    page,
    appUrl,
  }) => {
    if (saved) await page.addInitScript((v) => localStorage.setItem("pratinho-theme", v), saved);
    await page.goto(appUrl);
    await page.waitForSelector("#loginForm");
    await expect(page.locator("html")).toHaveClass(dark ? /theme-dark/ : /^(?!.*theme-dark)/);
    await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute(
      "content",
      dark ? "#171719" : "#f2f2f7",
    );
  });
}
