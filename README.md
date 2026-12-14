# Pratinho

Planejamento de alimentação infantil (12–23 meses): cardápio de 30 dias, banco de receitas,
lista de compras semanal e backup. Roda inteiramente no navegador, sem servidor: os dados ficam
em um banco SQLite ([sql.js](https://sql.js.org)) salvo no IndexedDB e no localStorage.

## Como rodar

Abra o `index.html` no navegador (funciona direto do disco, via `file://`). É preciso internet
para carregar as bibliotecas do CDN (Tailwind, Alpine.js e sql.js).

Login de demonstração: `admin` / `admin`. Ele **não** protege os dados: veja
[`src/js/auth/login.js`](src/js/auth/login.js).

## Comandos

Requer Node.js 18+. Rode `npm install` uma vez.

| Comando          | O que faz                                                     |
| ---------------- | ------------------------------------------------------------- |
| `npm run build`  | Gera `dist/pratinho.html`, um arquivo único com tudo embutido |
| `npm run seed`   | Regera `src/js/data/seed.js` a partir de `data/seed.sqlite`   |
| `npm run format` | Formata o código com Prettier                                 |
| `npm run check`  | Verifica a formatação sem alterar arquivos                    |

## Estrutura

```
index.html                 Página: marcação e ordem de carregamento de CSS/JS
data/seed.sqlite           Banco inicial (48 receitas + cardápio de 30 dias)
scripts/
  build.mjs                Gera dist/pratinho.html (arquivo único)
  seed.mjs                 Converte data/seed.sqlite em src/js/data/seed.js
src/
  styles/                  CSS, numerado na ordem da cascata
  js/
    core/
      state.js             Estado global (tela, dia, semana, filtros)
      dom.js               $, esc (escape de HTML), helpers de template, toast
      theme.js             Preferências e tema claro/escuro (componente Alpine)
    data/
      seed.js              GERADO: banco inicial em base64
      storage.js           IndexedDB
      database.js          Consultas SQLite (rows, meals, recipe) e save()
    ui/
      modal.js             Diálogo modal compartilhado
      navigation.js        Menu, barra inferior e render() (roteador de telas)
    views/                 Uma tela por arquivo: today, menu, recipes, shopping, guidance
    features/backup.js     Backup automático, histórico, exportar/importar/restaurar
    auth/login.js          Tela de login e menu da conta
    main.js                Inicialização
legacy/pratinho_sistema.html   Arquivo original (referência; não editar)
```

## Arquitetura

- **Scripts clássicos, sem bundler.** Os arquivos JS compartilham variáveis globais e são
  carregados em ordem pelo `index.html`. Isso mantém o app funcionando via `file://` (módulos ES
  não carregam assim). Um arquivo novo precisa entrar na lista de `<script>` do `index.html`,
  depois dos arquivos dos quais depende e antes do `main.js`.
- **Renderização.** `render()` (em `ui/navigation.js`) redesenha o menu e chama a função da tela
  atual (`renderToday`, `renderMenu`, `renderRecipes`, `renderShopping`, `renderGuidance`,
  `renderBackup`). As telas montam HTML com template strings, e os eventos usam `onclick` inline
  que chama funções globais.
- **Segurança de HTML.** Todo dado vindo do banco passa por `esc()` antes de entrar em um
  template.
- **Persistência.** Após qualquer alteração no banco, chame `save()` e depois `render()`.
- **CSS.** A ordem dos arquivos em `src/styles/` reproduz a cascata do arquivo original, onde
  estilos posteriores sobrescrevem os anteriores. Não reordene sem testar. Estilos novos vão no
  arquivo da tela correspondente ou em um novo arquivo no fim da lista.

### Banco de dados

| Tabela      | Conteúdo                                                                   |
| ----------- | -------------------------------------------------------------------------- |
| `recipes`   | `id, name, kind, ingredients (JSON: [{name, qty, unit, category}]), steps` |
| `menu`      | `day (1–30), slot, recipe`: 120 linhas (30 dias × 4 refeições)             |
| `checked`   | `week, item`: itens marcados na lista de compras                           |
| `favorites` | `recipe`: criada sob demanda por `ensureExtras()`                          |

Para alterar as receitas ou o cardápio iniciais, edite `data/seed.sqlite` (por exemplo, com o
DB Browser for SQLite) e rode `npm run seed`.

## Pontos conhecidos

- O login é só visual: as credenciais estão no código e os dados não são criptografados.
- No carregamento, o localStorage tem prioridade sobre o IndexedDB. Se uma gravação no
  localStorage falhar, uma versão antiga pode ser carregada.
- Depende de CDN, então não funciona offline. `cdn.tailwindcss.com` é a versão de
  desenvolvimento do Tailwind.
- Há CSS acumulado de versões anteriores, com regras sobrepostas e `!important`, que pode ser
  consolidado.
