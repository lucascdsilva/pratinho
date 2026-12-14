// Diálogo modal único (<dialog id="modal">) usado por todas as telas.

function show(html, recipeView = false) {
  const m = $("modal");
  m.classList.toggle("recipe-detail-modal", recipeView);
  if (recipeView) m.setAttribute("aria-labelledby", "recipeDetailTitle");
  else m.removeAttribute("aria-labelledby");
  m.innerHTML = html;
  if (!m.open) m.showModal();
  m.scrollTop = 0;
}
function closeModal() {
  $("modal").close();
}
