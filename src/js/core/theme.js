// Preferências locais e tema (claro / escuro / automático).

function prefGet(k, d) {
  try {
    return localStorage.getItem(k) || d;
  } catch {
    return d;
  }
}

function prefSet(k, v) {
  try {
    localStorage.setItem(k, v);
  } catch {}
}

let theme5 = prefGet("pratinho-theme", "auto");

function applyTheme5(v) {
  const dark = v === "dark" || (v === "auto" && matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.classList.toggle("theme-dark", dark);
  // Barra do sistema (app instalado / navegador móvel) acompanha o tema do app,
  // não só o do aparelho. Cores = fundo do body em 02-theme-ios.css / 04-components.css.
  document
    .querySelectorAll('meta[name="theme-color"]')
    .forEach((m) => m.setAttribute("content", dark ? "#171719" : "#f2f2f7"));
}

applyTheme5(theme5);
matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => applyTheme5(theme5));

// Componente Alpine ligado ao <body x-data="pratinhoUI">: seletor de tema e toast.
document.addEventListener("alpine:init", () =>
  Alpine.data("pratinhoUI", () => ({
    theme: theme5,
    themes: [
      { id: "light", label: "Claro" },
      { id: "dark", label: "Escuro" },
      { id: "auto", label: "Auto" },
    ],
    message: "",
    timer: null,
    setTheme(v) {
      this.theme = theme5 = v;
      prefSet("pratinho-theme", v);
      applyTheme5(v);
    },
    notify(v) {
      this.message = v;
      clearTimeout(this.timer);
      this.timer = setTimeout(() => (this.message = ""), 2800);
    },
  })),
);
