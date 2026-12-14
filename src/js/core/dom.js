// Utilitários de DOM e de geração de HTML.

const $ = (id) => document.getElementById(id);

/** Escapa texto para inserir com segurança em HTML. Use em TODO dado vindo do banco. */
const esc = (x) =>
  String(x ?? "").replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c],
  );

// Classes CSS reaproveitadas nos templates.
const btn = "ios-primary";
const light = "ios-secondary";
const panel = "ios-panel";
const field = "ios-field";

/** Gera um botão. `label` NÃO é escapado: passe apenas texto fixo. */
const button = (label, action, cls = btn) =>
  `<button class="${cls}" onclick="${action}">${label}</button>`;

/** Mostra uma mensagem temporária (o componente Alpine em theme.js escuta o evento). */
const toast5 = (message) =>
  window.dispatchEvent(new CustomEvent("pratinho-toast", { detail: message }));
