// Navegação: menu lateral, barra inferior e roteamento entre telas.

// Rodapé sempre visível: premissa do projeto (100% offline e seguro) e crédito ao criador
// original. Aparece no rodapé do menu lateral (computador), na barra inferior (celular) e na
// tela de senha. Os <p data-credit> do index.html são preenchidos aqui; a barra inferior é
// redesenhada em render().
const CREDIT_HTML =
  '<span class="app-premise">100% offline e seguro</span><span class="app-sep"> · </span><span class="app-author">Criado originalmente por <a href="https://github.com/arthur-oliveira-oficial" target="_blank" rel="noopener">Arthur Oliveira</a></span>';
document.querySelectorAll("[data-credit]").forEach((el) => (el.innerHTML = CREDIT_HTML));

const navIcons = {
  Hoje: '<path d="m3 10 9-7 9 7v10H3z"/><path d="M9 20v-7h6v7"/>',
  Cardápio:
    '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 10h18m-13 4h2m4 0h2m-8 3h2"/>',
  Receitas:
    '<path d="M4 4h7a3 3 0 0 1 3 3v14a4 4 0 0 0-4-3H4zM14 7a3 3 0 0 1 3-3h3v14h-2a4 4 0 0 0-4 3"/>',
  Compras:
    '<path d="M3 4h2l3 12h11l3-8H6"/><circle cx="9" cy="20" r="1"/><circle cx="18" cy="20" r="1"/>',
  Orientações: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6m0-10v1"/>',
  Backup:
    '<ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v14c0 4 16 4 16 0V5M4 12c0 4 16 4 16 0"/>',
  Menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
};
function iconFor(t) {
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${navIcons[t]}</svg>`;
}
function drawer(open) {
  $("drawer").classList.toggle("open", open);
  $("scrim").hidden = !open;
  document.body.classList.toggle("drawer-open", open);
  $("menuToggle").setAttribute("aria-expanded", String(open));
  if (open) $("drawer").querySelector(".side-close").focus();
}

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && $("drawer").classList.contains("open")) {
    drawer(false);
    $("menuToggle").focus();
  }
});

function navItem(t, bottom = false) {
  let active = t === tab || (bottom && t === "Menu" && ["Backup", "Orientações"].includes(tab));
  return `<button class="nav-item ${active ? "active" : ""}" ${active ? 'aria-current="page"' : ""} onclick="${t === "Menu" ? "drawer(true)" : `go('${t}')`}">${iconFor(t)}<span>${t}</span></button>`;
}
function go(t) {
  tab = t;
  drawer(false);
  render();
  window.scrollTo(0, 0);
}

/** Redesenha o menu e a tela atual (`tab`). Chame após qualquer mudança de estado. */
function render() {
  $("screenTitle").textContent = tab === "Hoje" ? "Pratinho" : tab;
  $("nav").innerHTML = [
    ["Planejamento", ["Hoje", "Cardápio"]],
    ["Biblioteca", ["Receitas", "Compras"]],
    ["Sistema", ["Orientações", "Backup"]],
  ]
    .map(
      ([label, items]) =>
        `<section class="side-group"><h2 class="side-group-label">${label}</h2>${items.map((t) => navItem(t)).join("")}</section>`,
    )
    .join("");
  $("bottomNav").innerHTML =
    ["Hoje", "Cardápio", "Receitas", "Compras", "Menu"].map((t) => navItem(t, true)).join("") +
    `<p class="app-credit nav-credit">${CREDIT_HTML}</p>`;
  let a = $("app");
  if (tab === "Hoje") renderToday(a);
  else if (tab === "Cardápio") renderMenu(a);
  else if (tab === "Receitas") renderRecipes(a);
  else if (tab === "Compras") renderShopping(a);
  else if (tab === "Orientações") renderGuidance(a);
  else renderBackup(a);
}
