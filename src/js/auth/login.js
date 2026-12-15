// Tela de entrada.
//
// A senha não é comparada com nada: ela abre a chave que criptografa os dados
// (security/vault.js). Sem a senha certa, a chave não abre e não há dados para mostrar.
//
// Fluxos:
//   setup   → primeira vez: cria a senha e mostra o código de recuperação (code)
//   unlock  → digita a senha
//   recover → esqueceu a senha: usa o código de recuperação e define outra (reset)

function lockApp(on) {
  document.body.classList.toggle("auth-locked", on);
  $("loginScreen").hidden = !on;
  $("appShell").inert = on;
  if (!on) {
    window.scrollTo(0, 0);
    $("screenTitle").setAttribute("tabindex", "-1");
    $("screenTitle").focus();
  }
}

function passwordInput(id, label, autocomplete) {
  return `<label for="${id}">${label}</label><div class="login-password"><input id="${id}" type="password" autocomplete="${autocomplete}" required><button type="button" class="login-reveal" aria-controls="${id}" aria-pressed="false">Mostrar</button></div>`;
}

// Campo de usuário oculto: ajuda gerenciadores de senha a guardar a senha do Pratinho.
const LOGIN_USERNAME = `<input type="text" name="username" autocomplete="username" value="Pratinho" hidden>`;

const LOGIN_VIEWS = {
  setup: {
    sub: "Crie uma senha para proteger os dados deste navegador.",
    body: () =>
      `${LOGIN_USERNAME}${passwordInput("loginNew", "Nova senha", "new-password")}${passwordInput("loginConfirm", "Confirme a senha", "new-password")}<p class="login-hint">Mínimo de ${MIN_PASSWORD} caracteres. A senha criptografa receitas, cardápio e backups: sem ela, ninguém abre os dados.</p>`,
    submit: "Criar senha",
    async run() {
      const problem = passwordProblem($("loginNew").value, $("loginConfirm").value);
      if (problem) return problem;
      showLogin("code", await createVault($("loginNew").value));
    },
  },
  code: {
    sub: "Senha criada. Guarde agora o seu código de recuperação.",
    body: (code) =>
      `${recoveryCodeMarkup(code)}<label class="login-check"><input type="checkbox" required> Guardei o código em local seguro</label>`,
    submit: "Continuar",
    run: () => enterApp({ migrating: true }),
  },
  unlock: {
    sub: "Digite sua senha para abrir os dados.",
    body: () => `${LOGIN_USERNAME}${passwordInput("loginPass", "Senha", "current-password")}`,
    submit: "Desbloquear",
    async run() {
      if (!(await unlockVault($("loginPass").value, "password"))) return "Senha incorreta.";
      return enterApp();
    },
    secondary: ["Esqueci a senha", "recover"],
  },
  recover: {
    sub: "Digite o código de recuperação que você guardou ao criar a senha.",
    body: () =>
      `<label for="loginCode">Código de recuperação</label><input id="loginCode" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="XXXX-XXXX-XXXX-XXXX-XXXX-XXXX" required>`,
    submit: "Continuar",
    async run() {
      if (!(await unlockVault($("loginCode").value, "recovery")))
        return "Código de recuperação incorreto.";
      showLogin("reset");
    },
    secondary: ["Voltar", "unlock"],
  },
  reset: {
    sub: "Código aceito. Defina uma nova senha.",
    body: () =>
      `${LOGIN_USERNAME}${passwordInput("loginNew", "Nova senha", "new-password")}${passwordInput("loginConfirm", "Confirme a senha", "new-password")}`,
    submit: "Salvar e entrar",
    async run() {
      const problem = passwordProblem($("loginNew").value, $("loginConfirm").value);
      if (problem) return problem;
      await changePassword($("loginNew").value);
      return enterApp();
    },
  },
};

/** Mostra um dos fluxos de LOGIN_VIEWS. */
function showLogin(mode, arg) {
  const view = LOGIN_VIEWS[mode];
  $("loginSub").textContent = view.sub;
  $("loginBody").innerHTML =
    `<form id="loginForm">${view.body(arg)}<p id="loginError" class="login-error" role="alert"></p><button type="submit" class="login-submit">${view.submit}</button>${view.secondary ? `<button type="button" class="login-secondary" data-go="${view.secondary[1]}">${view.secondary[0]}</button>` : ""}</form>`;
  const form = $("loginForm"),
    submit = form.querySelector(".login-submit");
  form.onsubmit = async (e) => {
    e.preventDefault();
    submit.disabled = true;
    submit.textContent = "Aguarde…";
    let error;
    try {
      error = await view.run();
    } catch (err) {
      error = err.message;
    }
    if (!form.isConnected) return; // o fluxo mudou de tela
    submit.disabled = false;
    submit.textContent = view.submit;
    if (error) {
      $("loginError").textContent = error;
      form.querySelector("input:not([hidden])")?.select?.();
    }
  };
  lockApp(true);
  // Com a landing page na frente, o foco vai para o campo só quando a pessoa entrar.
  if (!landingVisible()) form.querySelector("input:not([hidden])")?.focus();
}

function showLoginError(message) {
  $("loginBody").innerHTML = `<p class="login-error" role="alert">${esc(message)}</p>`;
}

/** Abre os dados com a chave já destravada. Devolve uma mensagem se não entrar. */
async function enterApp(options) {
  if (await startApp(options)) {
    lockApp(false);
    idleLockStart();
    return "";
  }
  return "Os dados salvos não foram abertos. Recarregue a página para tentar de novo.";
}

// Botões "Mostrar senha" e links entre fluxos.
$("loginBody").addEventListener("click", (e) => {
  const reveal = e.target.closest(".login-reveal");
  if (reveal) {
    const input = $(reveal.getAttribute("aria-controls"));
    const show = input.type === "password";
    input.type = show ? "text" : "password";
    reveal.textContent = show ? "Ocultar" : "Mostrar";
    reveal.setAttribute("aria-pressed", String(show));
  }
  const go = e.target.closest("[data-go]");
  if (go) showLogin(go.dataset.go);
});

/**
 * Bloquear: recarregar a página apaga a chave e os dados da memória.
 * Antes, espera terminar de gravar o que estiver na fila (data/database.js).
 */
window.logoutPratinho = async function () {
  try {
    await saveQueue;
  } catch {}
  location.reload();
};

// Fecha o menu da conta (rodapé do menu lateral) ao clicar fora ou apertar Esc.
document.addEventListener("click", (e) => {
  const p = document.querySelector(".side-profile[open]");
  if (p && !p.contains(e.target)) p.open = false;
});
document.addEventListener("keydown", (e) => {
  const p = document.querySelector(".side-profile[open]");
  if (e.key === "Escape" && p) {
    p.open = false;
    p.querySelector("summary").focus();
  }
});
