// Service worker do Pratinho. Este é o MODELO: o build (scripts/build.mjs) troca VERSION e
// FILES e grava dist/sw.js. Não é carregado pelo index.html.
//
// - Cache-first: depois da primeira visita o app abre sem internet.
// - Cada build gera uma VERSION nova (hash do conteúdo), o que muda os bytes deste arquivo e
//   faz o navegador instalar a versão nova em segundo plano.
// - A versão nova fica em espera ("waiting") até a página pedir SKIP_WAITING (botão
//   "Atualizar" em src/js/features/pwa.js); ao ativar, apaga os caches das versões antigas.
// - Os dados do usuário não passam por aqui: ficam no IndexedDB e no localStorage.

const VERSION = "__PRATINHO_VERSION__";
const FILES = ["__PRATINHO_FILES__"];
const PREFIX = "pratinho-";
const CACHE = PREFIX + VERSION;

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) =>
      // cache: "reload" ignora o cache HTTP do navegador (o GitHub Pages manda max-age=600),
      // para a versão nova não guardar arquivos da anterior.
      cache.addAll(FILES.map((file) => new Request(file, { cache: "reload" }))),
    ),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys()) {
        if (key.startsWith(PREFIX) && key !== CACHE) await caches.delete(key);
      }
      await self.clients.claim();
    })(),
  );
});

self.addEventListener("message", (event) => {
  if (event.data?.type === "SKIP_WAITING") self.skipWaiting();
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET" || new URL(request.url).origin !== location.origin) return;
  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE);
      const hit = await cache.match(request, { ignoreSearch: true });
      if (hit) return hit;
      try {
        return await fetch(request);
      } catch (error) {
        // Sem rede: qualquer navegação dentro do escopo abre o app.
        if (request.mode === "navigate") {
          const app = await cache.match("./");
          if (app) return app;
        }
        throw error;
      }
    })(),
  );
});
