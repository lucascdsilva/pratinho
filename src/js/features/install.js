// Instalar como app (PWA): orientação de acordo com o aparelho e o navegador.
//
// - Chrome/Edge (Android e computador): o navegador avisa que pode instalar
//   (beforeinstallprompt) e o botão "Instalar o Pratinho" abre o diálogo dele.
// - iPhone/iPad: o iOS não tem aviso nem botão de instalar para sites; só o caminho manual
//   Compartilhar › Adicionar à Tela de Início, que é explicado aqui.
// - Navegador embutido de outro app (WhatsApp, Instagram…): não instala; pede para abrir
//   no Safari ou no Chrome.
// - Arquivo único (file://): não instala; indica o endereço do site.
// O conteúdo vai em todo elemento [data-install]: landing page e diálogo da tela de Backup.

const SITE_URL = "https://lucascdsilva.github.io/pratinho/";
const IN_APP_BROWSER =
  /FBAN|FBAV|Instagram|WhatsApp|Line\/|Twitter|TikTok|musical_ly|Snapchat|LinkedInApp|Pinterest|GSA\//i;

let installPrompt = null;

addEventListener("beforeinstallprompt", (event) => {
  event.preventDefault(); // o botão abaixo abre o diálogo quando a pessoa quiser
  installPrompt = event;
  installRender();
});
addEventListener("appinstalled", () => {
  installPrompt = null;
  installRender();
});

function installPlatform() {
  if (IS_INSTALLED) return "installed";
  if (location.protocol === "file:") return "file";
  const ua = navigator.userAgent;
  if (IN_APP_BROWSER.test(ua)) return "inapp";
  // iPadOS se apresenta como Mac; a tela de toque denuncia.
  if (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) {
    return "ios";
  }
  if (installPrompt) return "prompt";
  return /Android/i.test(ua) ? "android" : "desktop";
}

const SHARE_ICON = `<svg class="install-glyph" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-label="Compartilhar" role="img"><path d="M12 15V3m0 0-4 4m4-4 4 4"/><path d="M8 10H6a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-7a2 2 0 0 0-2-2h-2"/></svg>`;

const INSTALL_VIEWS = {
  installed: () => `<p class="install-ok">O Pratinho já está instalado neste aparelho.</p>`,
  file: () =>
    `<p>Este é o arquivo baixado, que funciona sem instalar. Para ter o Pratinho como app, com ícone na tela inicial, abra no navegador do celular ou do computador:</p><p><a class="install-url" href="${SITE_URL}" target="_blank" rel="noopener">${SITE_URL.replace("https://", "")}</a></p>`,
  inapp: () =>
    `<p><strong>Abra no navegador para instalar.</strong> O link foi aberto dentro de outro app (WhatsApp, Instagram…), que não instala apps.</p><ol class="install-steps"><li>Toque no menu <b>⋯</b> desta tela.</li><li>Escolha <b>Abrir no Safari</b> (iPhone) ou <b>Abrir no Chrome</b> (Android).</li><li>Volte a esta seção e siga os passos.</li></ol>`,
  ios: () =>
    `<p>No iPhone e no iPad a instalação é pelo menu Compartilhar:</p><ol class="install-steps"><li>Abra esta página no <b>Safari</b>.</li><li>Toque em <b>Compartilhar</b> ${SHARE_ICON}. Nas versões mais novas do iOS, ele fica dentro do botão <b>⋯</b>.</li><li>Role a lista e toque em <b>Adicionar à Tela de Início</b>.</li><li>Deixe <b>Abrir como App Web</b> ligado, se aparecer, e toque em <b>Adicionar</b>.</li></ol><p class="install-note">Não achou a opção? O link pode ter sido aberto dentro de outro app: abra-o no Safari.</p>`,
  prompt: () =>
    `<p>Instale o Pratinho para ter o ícone na tela inicial e abrir sem internet, em tela cheia.</p><button type="button" class="install-button" data-install-now>Instalar o Pratinho</button>`,
  android: () =>
    `<ol class="install-steps"><li>Abra o menu do navegador (<b>⋮</b>).</li><li>Toque em <b>Instalar app</b> ou <b>Adicionar à tela inicial</b>.</li></ol><p class="install-note">Se a opção não aparecer, abra esta página no Chrome.</p>`,
  desktop: () =>
    `<ul class="install-steps"><li><b>Chrome ou Edge:</b> clique no ícone de instalar na barra de endereço ou procure “Instalar” no menu do navegador.</li><li><b>Safari no Mac:</b> menu <b>Arquivo › Adicionar ao Dock</b>.</li><li><b>Firefox:</b> não instala apps; use pelo navegador mesmo.</li></ul>`,
};

function installMarkup() {
  return INSTALL_VIEWS[installPlatform()]();
}

function installRender() {
  document.querySelectorAll("[data-install]").forEach((el) => (el.innerHTML = installMarkup()));
}

/** Diálogo "Instalar o app" (tela de Backup). */
function installDialog() {
  show(
    `<h2 class="font-bold text-xl mb-3">Instalar o app</h2><div class="install-dialog" data-install>${installMarkup()}</div><button class="${light} mt-3" type="button" onclick="closeModal()">Fechar</button>`,
  );
}

document.addEventListener("click", async (event) => {
  if (!event.target.closest("[data-install-now]") || !installPrompt) return;
  const prompt = installPrompt;
  installPrompt = null; // o evento só pode ser usado uma vez
  await prompt.prompt();
  await prompt.userChoice.catch(() => {});
  installRender();
});

installRender();
