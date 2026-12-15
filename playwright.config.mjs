// Testes de ponta a ponta (Playwright). Uso: npm test (o pretest gera dist/).
//
// Três ambientes, cada um com seus arquivos de teste:
//   desenvolvimento  index.html aberto do disco (file://)          — tests/app/*
//   arquivo-unico    dist/pratinho.html aberto do disco (file://)  — tests/app/*
//   site             dist/ servido por HTTP, como no GitHub Pages  — tests/site/*
import { defineConfig } from "@playwright/test";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL(".", import.meta.url));
const SITE_PORT = 4173;

export default defineConfig({
  testDir: "tests",
  outputDir: "test-results",
  timeout: 90_000,
  expect: { timeout: 15_000 },
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: {
    browserName: "chromium",
    acceptDownloads: true,
    trace: "retain-on-failure",
  },
  webServer: {
    command: `node scripts/serve.mjs dist ${SITE_PORT}`,
    url: `http://127.0.0.1:${SITE_PORT}/`,
    reuseExistingServer: !process.env.CI,
  },
  projects: [
    {
      name: "desenvolvimento",
      testMatch: "app/**/*.spec.mjs",
      use: { appUrl: `file://${root}index.html` },
    },
    {
      name: "arquivo-unico",
      testMatch: "app/**/*.spec.mjs",
      use: { appUrl: `file://${root}dist/pratinho.html` },
    },
    {
      name: "site",
      testMatch: "site/**/*.spec.mjs",
      use: { appUrl: `http://127.0.0.1:${SITE_PORT}/` },
    },
  ],
});
