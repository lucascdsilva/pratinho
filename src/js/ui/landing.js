// Landing page: primeira tela quando o Pratinho é aberto no navegador.
//
// A decisão de mostrar fica num <script> no <head> do index.html (classe "show-landing" no
// <html>), para não piscar a tela de senha antes. Regras:
//   - app instalado (display-mode standalone / navigator.standalone): nunca aparece;
//   - depois que a pessoa toca em "Começar"/"Entrar", some até fechar a aba (sessionStorage),
//     para que recarregar, bloquear ou atualizar voltem direto para a senha;
//   - "Conhecer o Pratinho", na tela de senha, mostra de novo.
// O "cadastro" é criar a senha deste aparelho (auth/login.js): não há conta nem servidor.

const IS_INSTALLED =
  matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
const LANDING_ENTERED_KEY = "pratinho-entered";

function landingVisible() {
  return document.documentElement.classList.contains("show-landing");
}

function landingEnter() {
  try {
    sessionStorage.setItem(LANDING_ENTERED_KEY, "1");
  } catch {}
  document.documentElement.classList.remove("show-landing");
  window.scrollTo(0, 0);
  $("loginForm")?.querySelector("input:not([hidden])")?.focus();
}

function landingShow() {
  try {
    sessionStorage.removeItem(LANDING_ENTERED_KEY);
  } catch {}
  document.documentElement.classList.add("show-landing");
  window.scrollTo(0, 0);
  $("landingCta").focus();
}

/** Ajusta as chamadas quando já se sabe se há dados neste aparelho (main.js). */
function landingSetMode(hasVault) {
  $("landingCta").textContent = $("landingFinalCta").textContent = hasVault
    ? "Entrar"
    : "Criar minha senha";
  $("landingTopCta").textContent = hasVault ? "Entrar" : "Começar";
  $("landingCtaNote").textContent = hasVault
    ? "Seus dados estão neste aparelho. Entre com a sua senha."
    : "Grátis. Sem conta e sem e-mail: a senha fica só neste aparelho.";
}

document.addEventListener("click", (event) => {
  if (event.target.closest("[data-enter]")) landingEnter();
  else if (event.target.closest("[data-landing]")) landingShow();
});

if (IS_INSTALLED) document.querySelector(".login-about")?.remove();
