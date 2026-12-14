// Tela "Cardápio": grade dos 30 dias e troca de refeições.

function renderMenu(a) {
  let m = meals(1, 30);
  a.innerHTML = `<section class="cardapio-page"><div class="cardapio-top"><div><h2 class="text-2xl font-bold">Cardápio de 30 dias</h2><p>Visualize o mês inteiro de forma mais clara e troque refeições quando precisar.</p></div><div class="cardapio-actions no-print"><label class="cardapio-jump"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4m10-4v4M3 10h18"/></svg><span><strong>Ir para um dia</strong><small>Selecione rapidamente</small></span><select aria-label="Ir para um dia do cardápio" onchange="document.getElementById('menu-day-'+this.value)?.scrollIntoView({behavior:'smooth',block:'start'})"><option value="">Escolher dia…</option>${Array.from({ length: 30 }, (_, i) => `<option value="${i + 1}">Dia ${String(i + 1).padStart(2, "0")}</option>`).join("")}</select></label><button class="cardapio-print" onclick="window.print()">Imprimir / salvar PDF</button></div></div><div class="cardapio-stats"><article class="cardapio-stat"><span>Dias planejados</span><strong>30</strong></article><article class="cardapio-stat"><span>Refeições por dia</span><strong>4</strong></article><article class="cardapio-stat"><span>Total de refeições</span><strong>${rows("SELECT COUNT(*) AS n FROM menu")[0].n}</strong></article></div><div class="cardapio-grid">${Array.from(
    { length: 30 },
    (_, i) => {
      let dayMeals = slots.map((s, j) => {
        let r = m.find((x) => x.day === i + 1 && x.slot === s);
        return { slot: s, idx: j, recipe: r };
      });
      return `<article id="menu-day-${i + 1}" class="menu-day-card"><div class="menu-day-head"><div><strong>Dia ${String(i + 1).padStart(2, "0")}</strong><small>${["Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado", "Domingo"][i % 7]} · 4 refeições</small></div><button class="menu-day-open no-print" onclick="day=${i + 1};go('Hoje')" title="Abrir dia no painel diário">→</button></div><div class="menu-slot-grid">${dayMeals.map(({ slot, idx, recipe: r }) => `<section class="menu-slot"><div class="menu-slot-top"><span class="menu-slot-label">${esc(slot)}</span><span class="menu-slot-time">${["7h", "11h30", "15h", "18h30"][idx]}</span></div><h3 class="menu-slot-title">${esc(r.name)}</h3><div class="menu-slot-actions no-print"><button class="ios-primary" onclick="detail(${Number(r.id)})"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 5h6a2 2 0 0 1 2 2v13a3 3 0 0 0-3-3H4zM20 5h-6a2 2 0 0 0-2 2v13a3 3 0 0 1 3-3h5z"/></svg>Ver receita</button><button class="ios-secondary" onclick="swap(${i + 1},${idx})"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h15m-4-4 4 4-4 4M20 17H5m4-4-4 4 4 4"/></svg>Trocar</button></div></section>`).join("")}</div></article>`;
    },
  ).join("")}</div></section>`;
}

function swap(d, j) {
  let s = slots[j],
    k = j === 1 || j === 3 ? "Refeição principal" : s;
  show(
    `<h2 class="font-bold text-xl mb-3">Trocar ${s} · dia ${d}</h2><select id="choice" class="${field}">${rows(
      "SELECT id,name FROM recipes WHERE kind=? ORDER BY name",
      [k],
    )
      .map((r) => `<option value="${Number(r.id)}">${esc(r.name)}</option>`)
      .join(
        "",
      )}</select>${button("Salvar", `applySwap(${d},${j})`)} ${button("Cancelar", "closeModal()", light)}`,
  );
}
function applySwap(d, j) {
  db.run("UPDATE menu SET recipe=? WHERE day=? AND slot=?", [+$("choice").value, d, slots[j]]);
  db.run("DELETE FROM checked WHERE week=?", [Math.ceil(d / 7)]);
  save();
  closeModal();
  render();
}
