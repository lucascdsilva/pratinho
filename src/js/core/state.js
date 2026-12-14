// Estado global do aplicativo.
//
// Os scripts são clássicos (não módulos ES) para o app abrir direto do disco
// via file://. Por isso o estado é compartilhado por variáveis globais, e os
// arquivos precisam ser carregados na ordem definida no index.html.

/** Banco SQLite em memória (instância de SQL.Database) e o módulo sql.js. */
let db, SQL;

/** Tela atual: 'Hoje' | 'Cardápio' | 'Receitas' | 'Compras' | 'Orientações' | 'Backup'. */
let tab = "Hoje";

/** Semana selecionada na lista de compras (1–5) e dia selecionado na tela Hoje (1–30). */
let week = 1,
  day = 1;

/** Filtros da tela de receitas. */
let search = "",
  kindFilter = "",
  favoritesOnly = false;

/** Refeições do dia, na ordem em que aparecem (também são os valores de menu.slot no banco). */
const slots = ["Café da manhã", "Almoço", "Lanche da tarde", "Jantar"];
