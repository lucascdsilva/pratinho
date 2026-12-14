// Tela "Receitas": busca, filtros, favoritas, detalhe e cadastro/edição.

function renderRecipes(a) {
  a.innerHTML = `<div class="recipes-heading"><h2 class="text-2xl font-bold">Banco de receitas</h2><div class="recipes-heading-actions"><div class="fav-segment" role="group" aria-label="Filtrar receitas"><button type="button" id="allRecipesToggle" aria-pressed="${!favoritesOnly}" onclick="setFavoritesFilter(false)">Todas</button><button type="button" id="favoritesToggle" aria-pressed="${favoritesOnly}" onclick="setFavoritesFilter(true)"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" aria-hidden="true"><path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-3-5.6 3 1.1-6.2L3 9.6l6.2-.9z"/></svg><span>Favoritas</span><span id="favCount" class="fav-count">0</span></button></div></div></div><div class="recipe-tools"><input type="search" aria-label="Buscar receita" class="${field}" placeholder="Buscar receita…" value="${esc(search)}" oninput="search=this.value;recipeList()"><details class="category-dropdown" id="categoryDropdown"><summary aria-label="Filtrar por categoria"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><path d="M4 7h16M7 12h10M10 17h4"/></svg><span id="categoryLabel">${esc(kindFilter || "Todas as categorias")}</span><svg class="category-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m7 10 5 5 5-5"/></svg></summary><div class="category-options" role="group" aria-label="Categorias">${["", "Café da manhã", "Lanche da tarde", "Refeição principal"].map((k, i) => `<button type="button" class="category-option ${k === kindFilter ? "selected" : ""}" aria-pressed="${k === kindFilter}" onclick="chooseCategory(${i})"><span>${esc(k || "Todas as categorias")}</span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12 4 4L19 6"/></svg></button>`).join("")}</div></details><button type="button" class="ios-primary new-recipe-action" onclick="edit(0)">Nova receita</button></div><p id="recipeCount" class="recipe-count" role="status"></p><div id="recipeList" aria-label="Lista de receitas"></div>`;
  recipeList();
}

function recipeList() {
  ensureExtras();
  let favs = new Set(rows("SELECT recipe FROM favorites").map((x) => x.recipe));
  let a = rows("SELECT * FROM recipes ORDER BY kind,name").filter(
    (r) =>
      r.name.toLocaleLowerCase("pt-BR").includes(search.toLocaleLowerCase("pt-BR")) &&
      (!kindFilter || r.kind === kindFilter) &&
      (!favoritesOnly || favs.has(r.id)),
  );
  if ($("favCount"))
    $("favCount").textContent = rows(
      "SELECT COUNT(*) AS n FROM favorites f JOIN recipes r ON r.id=f.recipe",
    )[0].n;
  $("recipeCount").textContent = a.length + " receita(s) encontrada(s)";
  $("recipeList").innerHTML =
    a
      .map(
        (r) =>
          `<article class="recipe-list-item"><div class="recipe-list-main"><div class="recipe-list-text"><p>${esc(r.kind)}</p><h3>${esc(r.name)}</h3></div></div><div class="recipe-list-actions"><button class="fav-btn ${favs.has(r.id) ? "fav-active" : ""}" aria-label="Favoritar ou desfavoritar receita" aria-pressed="${favs.has(r.id)}" onclick="favorite(${Number(r.id)})"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" aria-hidden="true"><path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-3-5.6 3 1.1-6.2L3 9.6l6.2-.9z"/></svg></button><details class="recipe-actions-menu"><summary aria-label="Abrir opções da receita">⋯</summary><div class="recipe-popover">${button("Ver receita", `detail(${Number(r.id)})`, light)} ${button("Editar", `edit(${Number(r.id)})`, light)} <button class="ios-secondary danger" onclick="removeRecipe(${Number(r.id)})">Excluir</button></div></details></div></article>`,
      )
      .join("") ||
    `<div class="ios-panel p-4">${favoritesOnly ? "Nenhuma favorita corresponde aos filtros. Toque em Todas para voltar às receitas." : "Nenhuma receita encontrada."}</div>`;
}

function detail(id) {
  let r = recipe(id);
  if (!r) return;
  let ingredients = JSON.parse(r.ingredients);
  let steps = String(r.steps)
    .trim()
    .split(/(?<=[.!?])\s+(?=[A-ZÀ-Ú])/u)
    .filter(Boolean);
  show(
    `<div class="rd-shell"><header class="rd-header"><div class="rd-kicker"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4 4h6a2 2 0 0 1 2 2v14a4 4 0 0 0-4-3H4zM12 6a2 2 0 0 1 2-2h6v13h-4a4 4 0 0 0-4 3"/></svg> ${esc(r.kind)}</div><button type="button" class="rd-close" aria-label="Fechar receita" onclick="closeModal()" autofocus><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="m6 6 12 12M18 6 6 18"/></svg></button><h2 id="recipeDetailTitle">${esc(r.name)}</h2><p class="rd-meta">1 preparação infantil <span>·</span> Quantidades indicativas</p></header><div class="rd-content"><section class="rd-section"><div class="rd-section-heading"><h3>Ingredientes</h3><span>${ingredients.length} itens</span></div><ul class="rd-ingredients">${ingredients.map((i) => `<li><span>${esc(i.name)}</span><strong>${esc(i.qty)} ${esc(i.unit)}</strong></li>`).join("")}</ul></section><section class="rd-section"><div class="rd-section-heading"><h3>Modo de preparo</h3></div><ol class="rd-steps">${steps.map((step, i) => `<li><span class="rd-step-number">${String(i + 1).padStart(2, "0")}</span><p>${esc(step)}</p></li>`).join("")}</ol></section><aside class="rd-note"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-9v1"/></svg><div><strong>Cuidados ao servir</strong><p>Sirva morno, com textura segura e supervisão. Não force a quantidade.</p></div></aside></div><footer class="rd-footer"><button type="button" onclick="closeModal()">Concluir</button></footer></div>`,
    true,
  );
}

function edit(id) {
  let r = id ? recipe(id) : { name: "", kind: "Café da manhã", ingredients: "[]", steps: "" };
  show(
    `<h2 class="font-bold text-xl mb-3">${id ? "Editar" : "Nova"} receita</h2><form onsubmit="event.preventDefault();storeRecipe(${id})"><label>Nome<input id="rn" class="${field}" required value="${esc(r.name)}"></label><label>Categoria<select id="rk" class="${field}" ${id && rows("SELECT 1 FROM menu WHERE recipe=?", [id]).length ? "disabled" : ""}>${["Café da manhã", "Lanche da tarde", "Refeição principal"].map((k) => `<option ${k === r.kind ? "selected" : ""}>${k}</option>`).join("")}</select></label><label>Ingredientes (um por linha: nome; quantidade; unidade; categoria)<textarea id="ri" required rows="7" class="${field}" placeholder="Banana; 50; g; Hortifruti">${esc(
      JSON.parse(r.ingredients)
        .map((i) => [i.name, i.qty, i.unit, i.category].join("; "))
        .join("\n"),
    )}</textarea></label><label>Modo de preparo<textarea id="rs" required rows="5" class="${field}">${esc(r.steps)}</textarea></label><p id="err" class="text-red-700 mb-2"></p><button class="${btn}" type="submit">Salvar</button> <button class="${light}" type="button" onclick="closeModal()">Cancelar</button></form>`,
  );
}
function storeRecipe(id) {
  try {
    let name = $("rn").value.trim(),
      steps = $("rs").value.trim();
    if (!name || !steps) throw Error("Preencha nome e preparo.");
    let items = $("ri")
      .value.trim()
      .split("\n")
      .filter((x) => x.trim())
      .map((line) => {
        let [name, q, unit, category, ...extra] = line.split(";").map((x) => x.trim());
        let qty = Number((q || "").replace(",", "."));
        if (!name || !unit || !category || !Number.isFinite(qty) || qty <= 0 || extra.length)
          throw Error("Confira o formato de cada ingrediente.");
        return { name, qty, unit, category };
      });
    if (!items.length) throw Error("Informe ingredientes.");
    let vals = [name, $("rk").value, JSON.stringify(items), steps];
    db.run(
      id
        ? "UPDATE recipes SET name=?,kind=?,ingredients=?,steps=? WHERE id=?"
        : "INSERT INTO recipes(name,kind,ingredients,steps) VALUES(?,?,?,?)",
      id ? [...vals, id] : vals,
    );
    db.run("DELETE FROM checked");
    save();
    closeModal();
    render();
  } catch (e) {
    $("err").textContent = e.message;
  }
}
async function removeRecipe(id) {
  if (rows("SELECT 1 FROM menu WHERE recipe=?", [id]).length)
    return alert("Receita em uso. Substitua-a no cardápio antes de excluir.");
  if (confirm("Excluir esta receita?")) {
    if (!(await bkBefore("Antes de excluir receita"))) return;
    ensureExtras();
    db.run("DELETE FROM favorites WHERE recipe=?", [id]);
    db.run("DELETE FROM recipes WHERE id=?", [id]);
    save();
    render();
  }
}

function favorite(id) {
  ensureExtras();
  if (rows("SELECT 1 FROM favorites WHERE recipe=?", [id]).length) {
    db.run("DELETE FROM favorites WHERE recipe=?", [id]);
    toast5("Favorito removido");
  } else {
    db.run("INSERT INTO favorites VALUES(?)", [id]);
    toast5("Receita favoritada");
  }
  save();
  recipeList();
}

// Filtros (favoritas e categoria) e fechamento dos menus suspensos.

function setFavoritesFilter(value) {
  favoritesOnly = value;
  document.getElementById("favoritesToggle")?.setAttribute("aria-pressed", String(value));
  document.getElementById("allRecipesToggle")?.setAttribute("aria-pressed", String(!value));
  recipeList();
}
function chooseCategory(i) {
  kindFilter = ["", "Café da manhã", "Lanche da tarde", "Refeição principal"][i];
  const d = document.getElementById("categoryDropdown");
  if (!d) return;
  document.getElementById("categoryLabel").textContent = kindFilter || "Todas as categorias";
  d.querySelectorAll(".category-option").forEach((b, j) => {
    b.classList.toggle("selected", i === j);
    b.setAttribute("aria-pressed", String(i === j));
  });
  d.open = false;
  d.querySelector("summary").focus();
  recipeList();
}
document.addEventListener("click", (e) => {
  const d = document.getElementById("categoryDropdown");
  if (d?.open && !d.contains(e.target)) d.open = false;
});
document.addEventListener("keydown", (e) => {
  const d = document.getElementById("categoryDropdown");
  if (e.key === "Escape" && d?.open) {
    d.open = false;
    d.querySelector("summary").focus();
  }
});
document.addEventListener("click", (e) => {
  document.querySelectorAll(".recipe-actions-menu[open]").forEach((d) => {
    if (!e.target.closest(".recipe-actions-menu")) d.removeAttribute("open");
  });
});
