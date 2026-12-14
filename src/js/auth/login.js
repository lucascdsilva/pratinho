// Tela de login e menu da conta.
//
// ATENÇÃO: este login é apenas uma tela de entrada, NÃO é segurança. As
// credenciais (admin/admin) estão no código e os dados ficam abertos no
// armazenamento do navegador. Não use para proteger informações sensíveis.

(function () {
  const screen = document.getElementById("loginScreen"),
    shell = document.getElementById("appShell"),
    form = document.getElementById("loginForm"),
    user = document.getElementById("loginUser"),
    pass = document.getElementById("loginPass"),
    error = document.getElementById("loginError"),
    reveal = document.getElementById("loginReveal");
  function lock(on) {
    document.body.classList.toggle("auth-locked", on);
    screen.hidden = !on;
    shell.inert = on;
    if (on) {
      form.reset();
      pass.type = "password";
      reveal.textContent = "Mostrar";
      reveal.setAttribute("aria-pressed", "false");
      error.textContent = "";
      user.focus();
    } else {
      window.scrollTo(0, 0);
      document.getElementById("screenTitle").setAttribute("tabindex", "-1");
      document.getElementById("screenTitle").focus();
    }
  }
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    if (user.value.trim() === "admin" && pass.value === "admin") {
      pass.value = "";
      error.textContent = "";
      lock(false);
    } else {
      error.textContent = "Usuário ou senha incorretos.";
      pass.value = "";
      pass.focus();
    }
  });
  reveal.addEventListener("click", () => {
    const show = pass.type === "password";
    pass.type = show ? "text" : "password";
    reveal.textContent = show ? "Ocultar" : "Mostrar";
    reveal.setAttribute("aria-pressed", String(show));
  });
  window.logoutPratinho = function () {
    if (document.getElementById("modal").open) document.getElementById("modal").close();
    drawer(false);
    lock(true);
  };
  lock(true);
})();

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
