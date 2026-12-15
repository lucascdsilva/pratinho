// Pasta de backup externa com backups antigos sem criptografia (.sqlite de versões anteriores).
// O OPFS faz o papel da pasta escolhida (só funciona em origem http/https).
import { test, expect, open } from "../fixtures.mjs";

test("avisa e apaga só os backups antigos do app", async ({ page, appUrl }) => {
  page.on("dialog", (d) => d.accept());
  await open(page, appUrl);
  const result = await page.evaluate(async () => {
    const root = await navigator.storage.getDirectory();
    const folder = await root.getDirectoryHandle("pasta-backup", { create: true });
    const history = await folder.getDirectoryHandle("historico", { create: true });
    const put = async (dir, name) => {
      const w = await (await dir.getFileHandle(name, { create: true })).createWritable();
      await w.write("SQLite format 3");
      await w.close();
    };
    await put(folder, "pratinho_atual.sqlite");
    await put(history, "pratinho_backup_2026-01-01T10-00-00-000Z-abc123.sqlite");
    await put(history, "pratinho_backup_2026-01-02T10-00-00-000Z-def456.sqlite");
    await put(folder, "minha-planilha.sqlite"); // arquivo da pessoa: não pode ser tocado
    bk.folder = folder;
    await bkRun(true);
    go("Backup");
    const warning = document.querySelector(".bk-warning[role=alert]")?.textContent || "";
    await bkPurgeLegacy();
    const names = async (dir) => {
      const list = [];
      for await (const [name] of dir.entries()) list.push(name);
      return list.sort();
    };
    return {
      warning,
      root: await names(folder),
      history: await names(history),
      after: !!document.querySelector(".bk-warning[role=alert]"),
    };
  });
  expect(result.warning).toContain("3 backup(s)");
  expect(result.root).toEqual(["historico", "minha-planilha.sqlite", "pratinho_atual.pratinho"]);
  expect(result.history).toHaveLength(1);
  expect(result.history[0]).toMatch(/\.pratinho$/);
  expect(result.after, "aviso some depois de apagar").toBe(false);
});
