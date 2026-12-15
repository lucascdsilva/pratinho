# Backlog

## PWA (app instalável)

**Decisão:** hospedar no GitHub Pages, servindo `dist/` (`dist/index.html`, `manifest.webmanifest`,
`icons/` e `sw.js`). A CSP vai por `<meta http-equiv>`, pois o Pages não permite cabeçalhos
próprios.

- [x] **Fase 0 — Hospedagem.** Repositório público `lucascdsilva/pratinho`; GitHub Pages com
      HTTPS em <https://lucascdsilva.github.io/pratinho/>, publicado por
      `.github/workflows/pages.yml` a cada push na `master`. No ar: instalável
      (`Page.getInstallabilityErrors` vazio), service worker ativo e abre offline.
- [x] **Fase 1 — Manifest e ícones.** `manifest.webmanifest`, ícones 192/512/maskable/180,
      `theme-color` que acompanha o tema, metas iOS; build gera `dist/index.html`. Em
      `localhost`, `Page.getInstallabilityErrors` volta vazio no Chromium.
- [x] **Fase 2 — Service worker e atualização.** `build.mjs` gera `dist/sw.js` (modelo em
      `src/sw/sw.js`) com a lista de arquivos e o hash do conteúdo no nome do cache;
      cache-first; caches antigos apagados no `activate`; registro só em `dist/index.html`
      servido por HTTP(S); aviso "Nova versão disponível" com Atualizar/Depois.
- [x] **Fase 3 — Recursos do app instalado.** `navigator.storage.persist()` após o
      desbloqueio, com o estado em Backup; bloqueio por inatividade (padrão 5 min, configurável;
      o tempo em segundo plano conta, mas sair da tela não bloqueia sozinho); exportar backup
      via `navigator.share` em telas de toque, com download como alternativa.
- [x] **Landing page e instalação.** Primeira tela no navegador com chamada para criar a
      senha ou entrar; orientação de instalação por aparelho (o iPhone não oferece instalação
      sozinho: passos de Compartilhar › Adicionar à Tela de Início); botão de instalar no
      Chrome/Edge; Backup › Instalar o app.
- [ ] **Fase 4 — Migração.** A publicação automática já entrou na fase 0. Falta o aviso de
      primeira execução explicando como trazer dados da versão em arquivo (exportar
      `.pratinho` e importar). Cada origem (`file://`, `localhost`, domínio) tem
      armazenamento próprio: nada migra sozinho.
- [ ] **Fase 5 — Testes.** Instalabilidade, offline pelo SW, fluxo de atualização, suítes atuais
      e instalação manual em Android, iOS e desktop.

**Concluído quando:** o app publicado instala em Chrome/Edge/Android e Safari iOS, abre sem
internet e atualiza sem perder dados.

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

## Passkey (WebAuthn + PRF) como alternativa à senha

**Situação atual.** O app usa senha + criptografia (`src/js/security/vault.js`). A chave dos dados
fica protegida pela senha e pelo código de recuperação.

**Análise (testada no Chromium com autenticador virtual)**

|                                                | `file://`                   | `http://localhost` / HTTPS |
| ---------------------------------------------- | --------------------------- | -------------------------- |
| WebAuthn (`navigator.credentials`)             | bloqueado (`SecurityError`) | funciona                   |
| Extensão PRF (segredo de 32 bytes por passkey) | —                           | funciona                   |
| Web Crypto (usado hoje)                        | funciona                    | funciona                   |

- Sem servidor, só uma passkey com **PRF** protege de verdade: o segredo do PRF vira mais uma
  forma de proteger a mesma chave dos dados, como um terceiro "slot" no cofre, ao lado da senha
  e do código.
- **Pré-requisito:** hospedar o app em HTTPS (ex.: GitHub Pages). O `dist/pratinho.html` aberto
  do disco continuaria só com senha.
- O suporte ao PRF varia: Chrome e Edge recentes, Safari 18+ e Firefox 135+ suportam; Windows
  Hello e algumas chaves de segurança ainda falham ou dependem da versão. A senha e o código de
  recuperação continuam necessários como reserva.

**Proposta**

- Em Backup › Segurança: "Adicionar passkey" (só se `isSecureContext`, o origin não for `file:`
  e o PRF responder no cadastro).
- Guardar no cofre `passkeys: [{ credentialId, prfSalt, wrapped }]`.
- Na tela de entrada: botão "Entrar com passkey" quando houver passkey cadastrada.
- Arquivos `.pratinho` continuam abrindo só com senha ou código, para funcionar em qualquer
  navegador.

**Concluído quando:** cadastro, entrada e remoção da passkey funcionarem em HTTPS; em `file://`
a opção não aparecer; e senha e código continuarem funcionando.
