# Pratinho

Planejamento de alimentação infantil (12–23 meses): cardápio de 30 dias, banco de receitas,
lista de compras semanal e backup. Roda inteiramente no navegador, sem servidor: os dados ficam
em um banco SQLite ([sql.js](https://sql.js.org)) salvo no IndexedDB e no localStorage.

**No ar:** <https://lucascdsilva.github.io/pratinho/> (instalável como app; funciona offline
depois da primeira visita). Arquivo único para baixar:
<https://lucascdsilva.github.io/pratinho/pratinho.html>.

## Premissas

O Pratinho é **100% offline e seguro**. Toda mudança no projeto deve manter as duas coisas:

- **100% offline.** Nada é carregado da internet: sem CDN, sem servidor, sem fontes ou scripts
  externos, sem analytics. Bibliotecas ficam em `vendor/`, embutidas no build. O app funciona
  aberto direto do disco (`file://`) e, instalado como PWA, abre sem rede depois da primeira
  visita. O site no GitHub Pages só entrega os arquivos; não recebe dados.
- **Seguro.** Os dados ficam só no aparelho, criptografados (AES-GCM) com uma chave protegida pela
  senha e pelo código de recuperação. Nenhum dado sai do aparelho, exceto nos backups que a pessoa
  exporta, também criptografados. O app bloqueia sozinho após um tempo sem uso. Detalhes em
  [Segurança](#segurança).

## Como rodar

Requer Node.js 18+. Depois de clonar, rode uma vez:

```sh
npm install
```

Isso baixa as bibliotecas (Tailwind, Alpine.js e sql.js) e gera a pasta `vendor/`. Depois, abra o
`index.html` no navegador (funciona direto do disco, via `file://`). O app funciona **100%
offline**: nada é carregado da internet.

Para distribuir, rode `npm run build`. Ele gera duas versões em `dist/`:

- `dist/pratinho.html`: arquivo único, que abre offline em qualquer computador, sem Node.
- `dist/index.html` + `manifest.webmanifest` + `icons/`: versão para hospedar (GitHub Pages),
  instalável como app (PWA). Ver [PWA](#pwa).

Na primeira vez, o app pede para **criar uma senha** e mostra um **código de recuperação**. A
senha criptografa receitas, cardápio e backups (ver [Segurança](#segurança)).

## PWA

O app pode ser instalado (ícone na tela inicial, janela própria) quando servido por HTTPS. O plano
completo está em [BACKLOG.md](BACKLOG.md); hoje estão prontos o manifest, os ícones, as meta tags
(fase 1), o service worker com aviso de atualização (fase 2) e os recursos de app instalado:
armazenamento persistente, bloqueio automático e exportação pelo menu de compartilhar (fase 3).

- **Landing page** (`src/js/ui/landing.js`, `src/styles/17-landing.css`): primeira tela no
  navegador, com o que o app faz, a premissa 100% offline e seguro, os passos para começar e a
  chamada para criar a senha ("Criar minha senha") ou entrar ("Entrar"), conforme já existam
  dados no aparelho. Um `<script>` no `<head>` decide antes da primeira pintura: não aparece no
  app instalado (`display-mode: standalone`) nem depois que a pessoa passou por ela na aba
  (`sessionStorage`), então recarregar, bloquear e atualizar voltam direto para a senha.
  "Conhecer o Pratinho", na tela de senha, mostra de novo.
- **Instalar** (`src/js/features/install.js`): orientação por aparelho, na landing e em Backup ›
  Instalar o app. Chrome/Edge: botão que abre o diálogo do navegador (`beforeinstallprompt`).
  iPhone/iPad: o iOS não tem aviso nem botão de instalar para sites, então mostra o caminho
  Compartilhar › Adicionar à Tela de Início. Navegador embutido (WhatsApp, Instagram…): pede para
  abrir no Safari/Chrome. Arquivo único: indica o endereço do site.
- **Publicação** (fase 0): `.github/workflows/pages.yml` roda `npm ci`, `npm run check` e
  `npm run build` e publica `dist/` no GitHub Pages a cada push na `master` (ou manualmente, em
  Actions › "Publicar no GitHub Pages" › Run workflow). HTTPS é obrigatório (HTTP redireciona). O
  Pages manda `cache-control: max-age=600`; por isso o service worker baixa os arquivos ignorando
  o cache HTTP. O Pages não permite cabeçalhos próprios: uma CSP, se vier, precisa ser
  `<meta http-equiv>`.

- As tags de PWA (`<link rel="manifest">`, `apple-touch-icon`, metas iOS) **não ficam no
  `index.html`**: o build as insere no lugar do comentário `<!-- pwa: … -->`, só em
  `dist/index.html`. Por `file://` o navegador bloqueia o manifest e não instala nada.
- Para testar a instalação localmente, sirva a pasta por HTTP (`localhost` conta como origem
  segura): `npm run build && npm run serve` e abra `http://127.0.0.1:4173/`. Para abrir no
  celular pela rede local use `HOST=0.0.0.0 npm run serve` (fora de `localhost` o service worker
  só funciona com HTTPS, então ali dá para ver a landing, mas não instalar).
- **Service worker:** o modelo fica em `src/sw/sw.js`; o build grava `dist/sw.js` com a lista de
  arquivos e `VERSION` = hash do conteúdo. Depois da primeira visita o app abre sem internet
  (cache-first). Os dados não passam pelo service worker: ficam no IndexedDB e no localStorage.
- **Atualização:** um build com conteúdo diferente gera outra `VERSION`. O navegador baixa a
  versão nova em segundo plano e `src/js/features/pwa.js` mostra "Nova versão disponível". Em
  "Atualizar", a página espera os salvamentos pendentes, ativa a versão nova (que apaga o cache
  antigo) e recarrega; a senha é pedida de novo. Em "Depois", a versão nova entra quando todas as
  janelas do app forem fechadas. O app procura atualização ao voltar para a tela e a cada hora.
- O registro só acontece em `dist/index.html` servido por HTTP(S): no `index.html` de
  desenvolvimento e no arquivo único não há `<link rel="manifest">`, e `pwa.js` não faz nada.
- **Armazenamento persistente:** ao desbloquear, o app pede `navigator.storage.persist()` para o
  navegador não apagar os dados quando faltar espaço. Chrome e Safari decidem sozinhos (app
  instalado costuma ganhar); o Firefox pergunta. O resultado aparece em Backup, com um aviso quando
  os dados podem ser apagados.
- **Exportar no celular:** em telas de toque com `navigator.share` para arquivos, "Exportar
  backup" abre o menu de compartilhar (salvar em Arquivos, e-mail…). Se o navegador recusar por
  falta de toque recente, aparece um botão para compartilhar com um segundo toque; outros erros, ou
  computador, baixam o arquivo.
- Tema padrão: **claro**. "Escuro" e "Auto" (seguir o aparelho) ficam no seletor de aparência e
  são guardados no localStorage. `theme-color` acompanha o tema escolhido (`applyTheme5` em
  `src/js/core/theme.js`).
- Ícones: edite `icons/icon.svg` (quadrado arredondado, usado em `any` e como favicon) ou
  `icons/icon-maskable.svg` (fundo sangrado, coração dentro da zona segura de 80%, usado em
  `maskable` e `apple-touch-icon`) e exporte os PNGs nos tamanhos do manifest: 192 e 512
  (`icon-*.png`), 512 (`icon-maskable-512.png`) e 180 (`apple-touch-icon.png`).

## Comandos

| Comando          | O que faz                                                               |
| ---------------- | ----------------------------------------------------------------------- |
| `npm install`    | Instala dependências e gera `vendor/`                                   |
| `npm run build`  | Gera `dist/pratinho.html` (arquivo único) e `dist/index.html` (PWA)     |
| `npm run seed`   | Regera `src/js/data/seed.js` a partir de `data/seed.sqlite`             |
| `npm run vendor` | Atualiza `vendor/` (bibliotecas e CSS do Tailwind)                      |
| `npm run format` | Formata o código com Prettier                                           |
| `npm run check`  | Verifica a formatação sem alterar arquivos                              |
| `npm run serve`  | Serve `dist/` em `http://127.0.0.1:4173/` (`serve.mjs [pasta] [porta]`) |
| `npm test`       | Gera o build e roda os testes no Chromium (Playwright)                  |

## Testes

Testes de ponta a ponta com [Playwright](https://playwright.dev), no Chromium. Na primeira vez,
baixe o navegador:

```sh
npx playwright install chromium   # no Linux, se faltar biblioteca: --with-deps
npm test                          # build + todos os testes
npx playwright test --project site tests/site/install.spec.mjs   # só um arquivo
npx playwright test --ui          # modo interativo
```

Os testes de `tests/app/` rodam em dois projetos: **desenvolvimento** (`index.html` por
`file://`) e **arquivo-unico** (`dist/pratinho.html`). Os de `tests/site/` rodam no projeto
**site**, com `dist/` servido por `scripts/serve.mjs` (service worker, instalação, pasta de
backup). Cada teste usa um perfil de navegador novo; por padrão já começa depois da landing
(`skipLanding` em `tests/fixtures.mjs`) e falha se a página lançar erro de JavaScript. Em caso de
falha, o trace fica em `test-results/` (`npx playwright show-trace …`).

| Arquivo                        | O que cobre                                                        |
| ------------------------------ | ------------------------------------------------------------------ |
| `app/auth.spec.mjs`            | Senha, código de recuperação, criptografia, backups e importação   |
| `app/storage.spec.mjs`         | Cópias no IndexedDB e no localStorage: a mais nova válida vence    |
| `app/migration.spec.mjs`       | Dados sem criptografia de versões antigas                          |
| `app/vault.spec.mjs`           | Troca de senha que só chegou a uma das cópias do cofre             |
| `app/offline.spec.mjs`         | Uso completo sem nenhuma requisição de rede                        |
| `app/installed-app.spec.mjs`   | Bloqueio por inatividade, armazenamento persistente, compartilhar  |
| `app/theme.spec.mjs`           | Tema claro padrão, escuro e automático                             |
| `app/landing.spec.mjs`         | Landing page, entrar, recarregar, bloquear, app instalado          |
| `site/service-worker.spec.mjs` | Cache, abrir offline, aviso e aplicação de versão nova             |
| `site/install.spec.mjs`        | Requisitos de instalação e orientação por aparelho (iPhone, iPad…) |
| `site/backup-folder.spec.mjs`  | Limpeza de backups antigos sem criptografia na pasta escolhida     |

## Estrutura

```
index.html                 Página: marcação e ordem de carregamento de CSS/JS
manifest.webmanifest       Manifest do app instalável (PWA)
icons/                     Ícones do app: icon.svg e icon-maskable.svg (fontes) + PNGs gerados
data/seed.sqlite           Banco inicial (48 receitas + cardápio de 30 dias)
scripts/
  build.mjs                Gera dist/pratinho.html (arquivo único), dist/index.html e dist/sw.js (PWA)
  seed.mjs                 Converte data/seed.sqlite em src/js/data/seed.js
  serve.mjs                Servidor estático local (npm run serve e testes)
  vendor.mjs               Copia as bibliotecas para vendor/ e gera o CSS do Tailwind
tailwind.config.js         Arquivos em que o Tailwind procura classes
playwright.config.mjs      Projetos de teste (desenvolvimento, arquivo-unico, site)
tests/                     Testes de ponta a ponta (fixtures.mjs, app/, site/)
vendor/                    GERADO no npm install (fora do git): bibliotecas de terceiros
  alpine.min.js            Alpine.js
  sql-wasm.js              sql.js
  sql-wasm-binary.js       sql-wasm.wasm em base64 (fetch não funciona via file://)
  tailwind.css             Só as classes do Tailwind usadas no projeto
  licenses/                Licenças das bibliotecas
src/
  styles/                  CSS, numerado na ordem da cascata (+ tailwind.input.css)
  sw/sw.js                 Modelo do service worker (o build gera dist/sw.js)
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
      landing.js           Landing page (primeira tela no navegador)
    views/                 Uma tela por arquivo: today, menu, recipes, shopping, guidance
    features/backup.js     Backup automático, histórico, exportar/importar/restaurar
    features/pwa.js        Registra o service worker e mostra o aviso de nova versão
    features/install.js    Orientação para instalar o app, de acordo com o aparelho
    security/
      vault.js             Criptografia: cofre de chaves, senha, código de recuperação, arquivos
      account.js           Alterar senha e gerar novo código (tela de Backup)
      idle-lock.js         Bloqueio automático por inatividade
    auth/login.js          Tela de entrada: criar senha, desbloquear, recuperar acesso
    main.js                Inicialização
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
- **Persistência.** Após qualquer alteração no banco, chame `save()` e depois `render()`. O banco
  é gravado em duas cópias: IndexedDB (principal) e localStorage (reserva). Cada uma guarda a
  data em que foi salva, e ao abrir o app vence a mais recente que estiver íntegra. Se o
  IndexedDB não responder na abertura, o app não grava nele naquela sessão, para não apagar dados
  que não foram carregados.
- **CSS.** A ordem dos arquivos em `src/styles/` reproduz a cascata do arquivo original, onde
  estilos posteriores sobrescrevem os anteriores. Não reordene sem testar. Estilos novos vão no
  arquivo da tela correspondente ou em um novo arquivo no fim da lista. O `vendor/tailwind.css`
  é carregado por último, como fazia o CDN.
- **Bibliotecas.** As versões ficam fixadas no `package.json`. O `vendor/` não vai para o git: é
  gerado a partir do `node_modules` no `npm install` e antes de cada `npm run build`. Para
  atualizar uma biblioteca, mude a versão, rode `npm install` e teste o app.
- **Tailwind.** O CSS contém só as classes encontradas no `index.html` e em `src/js`. Depois de
  usar uma classe do Tailwind que ainda não aparecia no projeto, rode `npm run vendor`.

### Segurança

Os dados ficam criptografados no navegador com Web Crypto. Funciona offline e via `file://`.

- **Envelope de chaves.** Uma chave aleatória (AES-GCM 256) criptografa os dados. O cofre
  (`vault`, no IndexedDB e no localStorage) guarda essa chave protegida duas vezes: pela senha e
  pelo código de recuperação, ambos derivados com PBKDF2-SHA512 (210 mil iterações). Trocar a
  senha só protege a chave de novo, sem recriptografar os dados.
- **O que é criptografado:** as duas cópias do banco, o histórico local de backups e os arquivos
  de backup. Os arquivos `.pratinho` (exportação e pasta externa) levam no cabeçalho a chave
  protegida pela senha e pelo código vigentes na hora do backup, então abrem em outro navegador.
- **Integridade.** O AES-GCM autentica os dados: cópias adulteradas, ou com a data de gravação
  trocada, são rejeitadas. Com o cofre criado, cópias sem criptografia não são aceitas.
- **Cofre.** Cada gravação do cofre recebe uma geração maior, e só a cópia mais recente vale:
  se uma troca de senha não chegar a uma das cópias, a senha antiga não volta a funcionar.
- **Desbloqueio.** A chave só existe em memória. "Bloquear", no menu da conta, espera os
  salvamentos pendentes, recarrega a página e apaga a chave e os dados da memória.
- **Bloqueio automático** (`src/js/security/idle-lock.js`). Depois de 5 minutos sem toque, tecla
  ou rolagem, o app bloqueia do mesmo jeito. O tempo em segundo plano conta: ao voltar, se passou
  do limite, bloqueia na hora. Sair da tela por si só não bloqueia (escolher um arquivo ou
  compartilhar um backup também tira o app da tela no celular). O tempo (1, 5, 15, 30 min ou
  nunca) fica em Backup › Segurança e é guardado no localStorage.
- **Migração.** Quem já tinha dados de versões anteriores cria a senha no primeiro acesso, e o
  banco e o histórico são criptografados nesse momento. A importação ainda aceita `.sqlite` sem
  criptografia (backups antigos).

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

- Sem a senha e sem o código de recuperação, **não há como abrir os dados**: não existe "esqueci
  a senha" fora do código.
- A criptografia protege os dados guardados. Com o app desbloqueado, quem estiver no aparelho
  vê os dados até o bloqueio automático (padrão: 5 minutos sem uso).
- Arquivos `.sqlite` gravados na pasta externa por versões anteriores continuam sem
  criptografia. A tela de Backup avisa quando eles existem e oferece um botão para apagá-los.
  Exportações `.sqlite` baixadas antes da criptografia também precisam ser apagadas à mão.
- Passkey (WebAuthn) não funciona via `file://`: veja o [BACKLOG.md](BACKLOG.md).
- Há CSS acumulado de versões anteriores, com regras sobrepostas e `!important`, que pode ser
  consolidado.

Melhorias planejadas: veja o [BACKLOG.md](BACKLOG.md).

## Créditos

Sistema criado originalmente por [Arthur Oliveira](https://github.com/arthur-oliveira-oficial).
Este repositório parte dessa versão e reorganiza o código, adiciona criptografia dos dados,
funcionamento 100% offline e instalação como app (PWA).
