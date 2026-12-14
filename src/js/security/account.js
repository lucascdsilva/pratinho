// Ações de segurança com o app destravado: alterar senha e gerar novo código de recuperação.
// Também reúne o que a tela de login reaproveita (validação de senha e exibição do código).

/** Devolve a mensagem de erro da nova senha, ou "" se estiver ok. */
function passwordProblem(password, confirmation) {
  if (normalizePassword(password).length < MIN_PASSWORD)
    return `A senha precisa ter pelo menos ${MIN_PASSWORD} caracteres.`;
  if (password !== confirmation) return "As senhas não conferem.";
  return "";
}

/** Bloco com o código de recuperação e o botão de copiar. */
function recoveryCodeMarkup(code) {
  return `<div class="recovery-code"><code id="recoveryCode">${esc(code)}</code><button type="button" class="recovery-copy" onclick="copyRecoveryCode(this)">Copiar</button></div><p class="recovery-help">Guarde este código fora do computador (papel ou gerenciador de senhas). Ele é a <strong>única</strong> forma de abrir os dados se você esquecer a senha, e não aparecerá de novo.</p>`;
}

async function copyRecoveryCode(button) {
  try {
    await navigator.clipboard.writeText($("recoveryCode").textContent);
    button.textContent = "Copiado";
  } catch {
    button.textContent = "Selecione e copie";
  }
}

/** Formulário em modal; `onSubmit` devolve uma mensagem de erro ou "" quando terminou. */
function securityForm(title, intro, fields, submitLabel, onSubmit) {
  show(
    `<h2 class="font-bold text-xl mb-3">${title}</h2><form id="securityForm"><p class="mb-3">${intro}</p>${fields
      .map(
        ([id, label, autocomplete]) =>
          `<label>${label}<input id="${id}" type="password" class="${field}" autocomplete="${autocomplete}" required></label>`,
      )
      .join(
        "",
      )}<p id="err" class="text-red-700 mb-2" role="alert"></p><button class="${btn}" type="submit">${submitLabel}</button> <button class="${light}" type="button" onclick="closeModal()">Cancelar</button></form>`,
  );
  $("securityForm").onsubmit = async (e) => {
    e.preventDefault();
    const submit = e.target.querySelector("[type=submit]");
    submit.disabled = true;
    try {
      $("err").textContent = (await onSubmit()) || "";
    } catch (err) {
      $("err").textContent = err.message;
    } finally {
      submit.disabled = false;
    }
  };
  $(fields[0][0]).focus();
}

function securityChangePassword() {
  securityForm(
    "Alterar senha",
    "Os dados continuam os mesmos. Backups exportados antes da troca continuam abrindo com a senha antiga.",
    [
      ["secCurrent", "Senha atual", "current-password"],
      ["secNew", "Nova senha", "new-password"],
      ["secConfirm", "Confirme a nova senha", "new-password"],
    ],
    "Alterar senha",
    async () => {
      const problem = passwordProblem($("secNew").value, $("secConfirm").value);
      if (problem) return problem;
      if (!(await checkPassword($("secCurrent").value))) return "Senha atual incorreta.";
      await changePassword($("secNew").value);
      closeModal();
      toast5("Senha alterada");
      return "";
    },
  );
}

function securityNewRecoveryCode() {
  securityForm(
    "Novo código de recuperação",
    "O código atual deixará de funcionar nos dados deste navegador.",
    [["secCurrent", "Senha atual", "current-password"]],
    "Gerar novo código",
    async () => {
      if (!(await checkPassword($("secCurrent").value))) return "Senha atual incorreta.";
      const code = await regenerateRecoveryCode();
      show(
        `<h2 class="font-bold text-xl mb-3">Novo código de recuperação</h2>${recoveryCodeMarkup(code)}<button class="${btn}" type="button" onclick="closeModal()">Guardei o código</button>`,
      );
      return "";
    },
  );
}
