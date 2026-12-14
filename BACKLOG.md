# Backlog

## Migrar para Vite com módulos ES

**Situação atual.** Os 15 arquivos de `src/js` são scripts clássicos que compartilham variáveis
globais. Eles dependem da ordem dos `<script>` no `index.html`, e não dá para saber de onde vem
cada função. As bibliotecas vão para `vendor/` por um script próprio (`scripts/vendor.mjs`), e o
arquivo único é montado por outro (`scripts/build.mjs`).

**Proposta.** Usar o [Vite](https://vite.dev) como servidor de desenvolvimento e bundler, com
módulos ES.

- Converter cada arquivo de `src/js` em módulo, com `import`/`export` explícitos.
- Usar o `vite-plugin-singlefile` para continuar gerando um único `dist/pratinho.html`, que abre
  offline via `file://`.
- Importar as bibliotecas direto do `node_modules`:
  - Alpine e sql.js por `import`;
  - o `sql-wasm.wasm` com `?url` ou `?inline`, mantendo-o embutido no arquivo único;
  - o Tailwind pelo PostCSS do Vite.
- Remover `vendor/`, `scripts/vendor.mjs` e `scripts/build.mjs`. O `scripts/seed.mjs` pode virar
  um import do `data/seed.sqlite`.
- Funções chamadas por `onclick` inline: no começo, expô-las em `window` para manter o
  comportamento. Depois, trocar aos poucos por `addEventListener` com atributos `data-*`.

**Ganhos**

- Dependências explícitas entre arquivos, sem ordem manual no HTML.
- Atualizar uma biblioteca passa a ser só `npm install`.
- `npm run dev` recarrega a página ao salvar.
- Abre caminho para testes (Vitest), lint (ESLint) e minificação.

**Custos e cuidados**

- O código-fonte deixa de abrir com duplo clique: para desenvolver, use `npm run dev`. O
  `dist/pratinho.html` continua abrindo assim.
- Manter a ordem da cascata do CSS (`src/styles/01…14`, Tailwind por último).

**Concluído quando**

- O `npm run dev` e o `npm run build` funcionarem.
- O `dist/pratinho.html` abrir offline sem nenhuma requisição de rede.
- O estilo calculado de todos os elementos ficar igual ao da versão atual em todas as telas,
  nos temas claro e escuro.
- A importação de backup malicioso continuar sendo recusada.
