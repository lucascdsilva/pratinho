// App instalável (PWA): registra o service worker (dist/sw.js) e avisa quando há versão nova.
//
// Só roda na versão hospedada: o build coloca <link rel="manifest"> apenas em dist/index.html,
// e por file:// service workers não existem. No index.html de desenvolvimento e no arquivo
// único (dist/pratinho.html) este arquivo não faz nada.

const PWA_ENABLED =
  "serviceWorker" in navigator &&
  location.protocol !== "file:" &&
  !!document.querySelector('link[rel="manifest"]');

/** true depois do clique em "Atualizar": a troca de service worker recarrega a página. */
let pwaUpdating = false;

function pwaShowUpdate(worker) {
  if ($("updateBanner")) return;
  const el = document.createElement("div");
  el.id = "updateBanner";
  el.className = "update-banner";
  el.setAttribute("role", "status");
  el.innerHTML = `<div class="update-text">
      <b>Nova versão disponível</b>
      <span>Seus dados continuam salvos. Depois de atualizar, digite a senha de novo.</span>
    </div>
    <div class="update-actions">
      <button type="button" class="update-later">Depois</button>
      <button type="button" class="update-now">Atualizar</button>
    </div>`;
  el.querySelector(".update-later").onclick = () => el.remove();
  el.querySelector(".update-now").onclick = async (event) => {
    const button = event.currentTarget;
    button.disabled = true;
    button.textContent = "Atualizando…";
    pwaUpdating = true;
    // Termina de gravar o que estiver na fila antes de recarregar.
    try {
      await saveQueue;
    } catch {}
    worker.postMessage({ type: "SKIP_WAITING" });
  };
  document.body.append(el);
}

async function pwaRegister() {
  const sw = navigator.serviceWorker;
  // Sem controller = primeira visita (ou recarga forçada): a ativação não deve recarregar.
  const hadController = !!sw.controller;
  const reg = await sw.register("sw.js");

  const offer = (worker) => worker && sw.controller && pwaShowUpdate(worker);
  offer(reg.waiting);
  reg.addEventListener("updatefound", () => {
    const worker = reg.installing;
    worker?.addEventListener("statechange", () => worker.state === "installed" && offer(worker));
  });

  let reloading = false;
  sw.addEventListener("controllerchange", () => {
    if (reloading || !(hadController || pwaUpdating)) return;
    reloading = true;
    location.reload();
  });

  // App instalado pode ficar aberto por dias: procura versão nova ao voltar e a cada hora.
  const check = () => reg.update().catch(() => {});
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") check();
  });
  setInterval(check, 60 * 60 * 1000);
}

if (PWA_ENABLED) {
  addEventListener("load", () =>
    pwaRegister().catch((error) => console.warn("Service worker não registrado:", error)),
  );
}
