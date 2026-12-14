// Tela "Compras": ingredientes da semana somados e checklist.

function renderShopping(a) {
  let items = {};
  for (let r of meals((week - 1) * 7 + 1, Math.min(week * 7, 30)))
    for (let i of JSON.parse(r.ingredients)) {
      let k = JSON.stringify([i.name, i.unit, i.category]);
      items[k] = (items[k] || 0) + Number(i.qty);
    }
  let checked = new Set(rows("SELECT item FROM checked WHERE week=?", [week]).map((r) => r.item));
  window.keys = Object.keys(items).sort(
    (a, b) => JSON.parse(a)[2].localeCompare(JSON.parse(b)[2]) || a.localeCompare(b),
  );
  let done = keys.filter((k) => checked.has(k)).length;
  let groups = [...new Set(keys.map((k) => JSON.parse(k)[2]))];
  a.innerHTML = `<section class="shop-page"><div class="shop-heading"><div><h2 class="text-2xl font-bold">Lista de compras</h2><p>Organize os ingredientes da semana.</p></div><button class="shop-print no-print" onclick="window.print()"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M6 9V3h12v6M6 17H4a2 2 0 0 1-2-2v-4a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2h-2"/><path d="M6 14h12v7H6z"/></svg> Imprimir / PDF</button></div><div class="shop-weekbar"><div class="shop-weeknav no-print"><button aria-label="Semana anterior" ${week === 1 ? "disabled" : ""} onclick="week--;render()">‹</button><details class="shop-weekmenu"><summary><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4m10-4v4M3 10h18"/></svg><span><strong>Semana ${week}</strong><small>Dias ${(week - 1) * 7 + 1}–${Math.min(week * 7, 30)}</small></span><span class="shop-chevron">⌄</span></summary><div class="shop-weekoptions">${[1, 2, 3, 4, 5].map((w) => `<button onclick="week=${w};render()" aria-current="${w === week}"><span>Semana ${w}<small>Dias ${(w - 1) * 7 + 1}–${Math.min(w * 7, 30)}</small></span>${w === week ? "✓" : ""}</button>`).join("")}</div></details><button aria-label="Próxima semana" ${week === 5 ? "disabled" : ""} onclick="week++;render()">›</button></div><span class="shop-weekprint">Semana ${week} · Dias ${(week - 1) * 7 + 1}–${Math.min(week * 7, 30)}</span></div><div class="shop-summary no-print"><div class="shop-summary-top"><div><span class="shop-muted">Progresso da semana</span><div class="shop-number" id="shopPercent">${keys.length ? Math.round((done / keys.length) * 100) : 0}%</div></div><span id="shopCount" class="shop-muted" role="status">${done} de ${keys.length} itens comprados</span></div><progress id="shopProgress" max="${keys.length || 1}" value="${done}"></progress><div class="shop-metrics"><div><span>Total de itens</span><strong>${keys.length}</strong></div><div><span>Comprados</span><strong id="shopDone">${done}</strong></div><div><span>Pendentes</span><strong id="shopPending">${keys.length - done}</strong></div></div></div><div class="shop-groups">${groups
    .map(
      (c) =>
        `<section class="shop-group"><h3>${esc(c)} <span>${keys.filter((k) => JSON.parse(k)[2] === c).length} itens</span></h3><ul class="shop-group-list" aria-label="${esc(c)}">${keys
          .map((k, i) => {
            let [n, u, cat] = JSON.parse(k);
            return cat !== c
              ? ""
              : `<li><label class="shop-row"><input type="checkbox" ${checked.has(k) ? "checked" : ""} onchange="checkItem(${i},this.checked)"><span class="shop-name">${esc(n)}</span><strong>${Number(items[k].toFixed(2)).toLocaleString("pt-BR")} ${esc(u)}</strong></label></li>`;
          })
          .join("")}</ul></section>`,
    )
    .join(
      "",
    )}</div><p class="shop-footnote">Quantidades em peso cru comestível para uma criança. Compre um pouco a mais para perdas. Lanche extra e refeições da família não incluídos.</p></section>`;
}

function checkItem(i, on) {
  db.run(
    on
      ? "INSERT OR IGNORE INTO checked VALUES(?,?)"
      : "DELETE FROM checked WHERE week=? AND item=?",
    [week, keys[i]],
  );
  save();
  let checked = new Set(rows("SELECT item FROM checked WHERE week=?", [week]).map((r) => r.item));
  let n = keys.filter((k) => checked.has(k)).length;
  $("shopCount").textContent = n + " de " + keys.length + " itens comprados";
  $("shopProgress").value = n;
  $("shopPercent").textContent = (keys.length ? Math.round((n / keys.length) * 100) : 0) + "%";
  $("shopDone").textContent = n;
  $("shopPending").textContent = keys.length - n;
}

// Fecha o seletor de semana ao clicar fora ou apertar Esc.
document.addEventListener("click", (e) => {
  document.querySelectorAll(".shop-weekmenu[open]").forEach((d) => {
    if (!d.contains(e.target)) d.open = false;
  });
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") {
    document.querySelectorAll(".shop-weekmenu[open]").forEach((d) => {
      d.open = false;
      d.querySelector("summary").focus();
    });
  }
});
