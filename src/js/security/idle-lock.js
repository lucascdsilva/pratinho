// Bloqueio automático: depois de N minutos sem uso, o app volta para a tela de senha
// (logoutPratinho recarrega a página e tira a chave e os dados da memória).
//
// O tempo conta desde o último toque, tecla ou rolagem, inclusive com o app em segundo
// plano: ao voltar para a tela, se já passou do limite, bloqueia na hora. Não bloqueia
// só por sair da tela, porque escolher um arquivo para importar ou compartilhar um
// backup também tira o app da tela no celular.
//
// A preferência fica no localStorage (não é segredo). 0 = nunca bloquear.

const IDLE_LOCK_KEY = "pratinho-lock-minutes";
const IDLE_LOCK_OPTIONS = [
  [1, "1 minuto"],
  [5, "5 minutos"],
  [15, "15 minutos"],
  [30, "30 minutos"],
  [0, "Nunca"],
];
const IDLE_LOCK_DEFAULT = 5;
const IDLE_CHECK_MS = 15000;

let idleLockMinutes = idleLockRead();
let idleLast = Date.now();
let idleTimer = null;

function idleLockRead() {
  const v = Number(prefGet(IDLE_LOCK_KEY, String(IDLE_LOCK_DEFAULT)));
  return IDLE_LOCK_OPTIONS.some(([m]) => m === v) ? v : IDLE_LOCK_DEFAULT;
}

function idleLockSet(value) {
  idleLockMinutes = Number(value);
  prefSet(IDLE_LOCK_KEY, String(idleLockMinutes));
  idleLast = Date.now();
}

function idleLockMarkup() {
  return `<div class="bk-row"><label class="bk-grow" for="idleLock"><strong>Bloquear automaticamente</strong><small>Pede a senha de novo depois desse tempo sem uso</small></label><select id="idleLock" onchange="idleLockSet(this.value)">${IDLE_LOCK_OPTIONS.map(
    ([m, label]) =>
      `<option value="${m}"${m === idleLockMinutes ? " selected" : ""}>${label}</option>`,
  ).join("")}</select></div>`;
}

function idleActivity() {
  idleLast = Date.now();
}

function idleCheck() {
  if (idleLockMinutes && Date.now() - idleLast >= idleLockMinutes * 60000) {
    idleLockStop();
    logoutPratinho();
  }
}

/** Liga a contagem. Chamado quando o app é desbloqueado (auth/login.js). */
function idleLockStart() {
  idleLast = Date.now();
  if (idleTimer) return;
  for (const type of ["pointerdown", "keydown", "wheel", "touchstart", "scroll"]) {
    addEventListener(type, idleActivity, { capture: true, passive: true });
  }
  document.addEventListener("visibilitychange", idleCheck);
  idleTimer = setInterval(idleCheck, IDLE_CHECK_MS);
}

function idleLockStop() {
  clearInterval(idleTimer);
  idleTimer = null;
  document.removeEventListener("visibilitychange", idleCheck);
}
