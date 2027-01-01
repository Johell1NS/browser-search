<p align="center">
  <img src="../img/logoMedium-browser-search.png" alt="browser-search logo" width="340">
</p>

<h1 align="center">browser-search</h1>

<p align="center">
  <b>Permita que seu agente de IA pesquise na web e leia as páginas que encontra, incluindo muitas que bloqueiam bots.</b><br>
  Grátis, na sua própria máquina, sem chaves de API.
</p>

<p align="center">
  <a href="https://github.com/Johell1NS/browser-search/releases"><img src="https://img.shields.io/github/v/release/Johell1NS/browser-search" alt="Release"></a>
  <a href="https://github.com/Johell1NS/browser-search/stargazers"><img src="https://img.shields.io/github/stars/Johell1NS/browser-search" alt="GitHub stars"></a>
  <a href="../LICENSE"><img src="https://img.shields.io/github/license/Johell1NS/browser-search" alt="License: MIT"></a>
  <a href="https://nodejs.org"><img src="https://img.shields.io/badge/node-%3E%3D20.19-brightgreen" alt="Node.js >=20.19"></a>
</p>

<p align="center">
  Funciona com OpenCode, Claude Code, Cursor, GitHub Copilot, OpenClaw e outros agentes compatíveis com skills.
</p>

<p align="center"><a href="../README.md">English</a> · <a href="README.zh-CN.md">简体中文</a> · <a href="README.es.md">Español</a> · <a href="README.ja.md">日本語</a> · <a href="README.ko.md">한국어</a> · <b>Português (Brasil)</b> · <a href="README.fr.md">Français</a> · <a href="README.de.md">Deutsch</a> · <a href="README.ru.md">Русский</a> · <a href="README.ar.md">العربية</a> · <a href="README.hi.md">हिन्दी</a> · <a href="README.it.md">Italiano</a></p>

## Veja em ação

<p align="center">
  <img src="../img/demo.gif" alt="Demonstração: o agente encontra a nota de The Odyssey no IMDb e o preço de uma RTX 4090 usada, inclusive em páginas que bloqueiam uma requisição simples" width="760">
</p>

<details>
<summary><b>O que o script retorna quando uma página está bloqueada</b></summary>

<br>

A Britannica recusou a requisição simples, então o script abriu a página com um navegador na mesma chamada:

```bash
node scripts/smart-extract.mjs "https://www.britannica.com/story/why-is-the-sky-blue"
```

```jsonc
// saída real, resumida
{
  "mode": "camofox",
  "results": [{
    "ok": true,
    "source": "camofox-render-text",
    "chars": 3669,
    "content": "… Why is the sky blue? The science behind blue skies and beautiful sunsets. …",
    "steps": [
      { "tool": "direct", "ok": false, "reason": "HTTP 403" },
      { "tool": "camofox-readability", "ok": true }
    ]
  }]
}
```

Você nunca digita esses comandos: você faz uma pergunta e o agente os executa.

</details>

⭐ **Foi útil para você? Uma estrela ajuda outras pessoas a encontrar a skill.**

## Primeiros passos

Você precisa de **Docker**, **Node.js** (22.20 ou superior para `npx skills`, ou 20.19 ou superior [clonando o repositório](#install-without-npx-skills)) e cerca de 5 GB de espaço em disco.

**1. Adicione a skill ao seu agente:**

```bash
npx skills add Johell1NS/browser-search
```

**2. Cole isto no seu agente**, que adapta a instalação ao seu sistema:

```text
Configure a skill browser-search neste computador. Ela já está instalada como skill: encontre a pasta dela e trabalhe a partir dali.

1. Leia SKILL.md e docker/setup.md.
2. Na pasta da skill, execute `npm install` e depois `node -e "import('cloakbrowser').then(c => c.ensureBinary())"`.
3. Inicie o SearXNG e o Camofox com Docker como descrito em docker/setup.md, adaptando os comandos ao meu sistema. Se já estiverem em execução, use-os. Publique as portas deles apenas em 127.0.0.1 e ative a saída JSON no settings.yml do SearXNG.
4. Gere valores aleatórios para CAMOFOX_API_KEY e CAMOFOX_ADMIN_KEY. Passe-os ao contêiner com um arquivo .env e defina os mesmos valores como variáveis de ambiente permanentes para os scripts. Não os mostre.
5. Execute `bash scripts/check.sh` e corrija o que ele apontar, até que todas as verificações passem.
6. Teste: faça uma pesquisa com scripts/searxng/searxng.mjs, leia um dos resultados com scripts/smart-extract.mjs e me diga como foi.

Pergunte antes de alterar ou remover um contêiner que já existe.
```

**3. Pergunte algo:**

> Pesquise na web as limitações atuais da replicação lógica do PostgreSQL e cite suas fontes.

Não há um `docker-compose.yml` pronto, e isso é proposital: seu agente lê o guia e monta a instalação adequada ao seu sistema operacional e ao seu hardware.

## O que seu agente ganha

- **Um só comando para ler qualquer página.** Primeiro vem uma requisição simples, e a resposta só é mantida quando com certeza está completa. As outras páginas são abertas com o Camofox, e as que ele não consegue ler são tentadas de novo com o CloakBrowser, sem deixar decisões para o agente.
- **Mais do que páginas web.** PDFs, feeds RSS e Atom, sitemaps, arquivos JSON e CSV. As 194 páginas da [especificação HTTP](https://www.rfc-editor.org/rfc/rfc9110.pdf) chegam em uma única chamada. Também pode encontrar imagens e salvá-las para o agente ver.
- **Muitos buscadores ao mesmo tempo.** O SearXNG consulta todos juntos e marca os resultados encontrados por vários buscadores. Se alguns falharem, a saída informa.
- **Texto limpo.** Menus, anúncios e avisos de cookies são removidos quando possível, assim o agente gasta menos tokens com eles.
- **Só as linhas necessárias.** O agente pode procurar algumas palavras em uma página ou em um PDF longo e receber apenas as linhas que as contêm.
- **Falhas visíveis.** Uma página que continua bloqueada volta como `ok: false` com o motivo, assim o agente não a confunde com o conteúdo.
- **Reparo automático.** Se o Camofox ou o SearXNG pararem de responder na sua máquina, os scripts os reiniciam e continuam.
- **Respostas baseadas em fontes.** A skill orienta o agente a pesquisar primeiro, comparar várias fontes e citá-las. Isso reduz as respostas inventadas, mas nenhuma ferramenta pode eliminá-las.

## Como funciona

```text
pergunta → SearXNG (pesquisa) → requisição simples (sem navegador)
  → Camofox (se precisar de navegador) → CloakBrowser (só se bloqueado)
  → resposta com fontes
```

| Ferramenta | Função | Executada como |
|---|---|---|
| [SearXNG](https://github.com/searxng/searxng) | Encontra páginas consultando muitos buscadores | Docker, porta 8080 |
| Requisição simples | Lê arquivos de texto e páginas cujo HTML já está completo, sem navegador | Node.js, com o pacote npm [linkedom](https://github.com/WebReflection/linkedom) |
| [Camofox](https://github.com/jo-inc/camofox-browser) | Lê as páginas que precisam de um navegador, com um baseado no Firefox, sempre ativo | Docker, porta 9377 |
| [CloakBrowser](https://github.com/CloakHQ/CloakBrowser) | Tenta de novo as páginas bloqueadas com um Chromium stealth, iniciado só quando necessário | Pacote npm |

Por que dois navegadores? O Camofox fica aberto e dá conta da maioria dos sites. O CloakBrowser começa do zero a cada vez, mas passa por algumas proteções que param o Camofox.

As regras que o agente segue estão em [SKILL.md](../SKILL.md): texto simples, que você pode editar.

## Comparação

| | browser-search | APIs externas de pesquisa e scraping | Leitura simples de página |
|---|---|---|---|
| Custo | Grátis, no seu hardware | Geralmente pago por uso | Grátis |
| Chave de API | Não | Geralmente | Não |
| Páginas feitas com JavaScript | Sim | Geralmente | Não |
| Páginas bloqueadas | Nova tentativa com um navegador stealth | Depende do serviço | Retorna o erro |
| Quem vê suas pesquisas | Os buscadores e os sites | Também o fornecedor | O site |
| Instalação | Docker, Node.js, cerca de 5 GB | Nenhuma | Nenhuma |

Uma API externa é mais indicada se você faz scraping em grande escala ou não pode usar Docker.

## Limites

- **Alguns sites ainda dizem não.** As proteções mais rígidas podem parar os dois navegadores. O resultado depende do site e do seu endereço IP.
- **Os buscadores podem limitar você.** Não há cota, mas eles podem suspender um endereço que envia consultas demais. O script as espaça.
- **Sem redes sociais.** Instagram, Facebook, TikTok, LinkedIn, X e Reddit exigem login ou bloqueiam bots. O agente usa apenas o que os resultados da pesquisa mostram.
- **Sem conteúdo pago nem logins.** A skill não os contorna.
- **Quase sem downloads.** Ela lê páginas e arquivos de texto. Os únicos arquivos que salva para você são as imagens, as capturas de tela e os PDFs que você pedir.

## Segurança

- **Mantenha tudo local.** Publique as portas do Docker apenas em `127.0.0.1` e guarde as chaves em variáveis de ambiente ou em um arquivo `.env`, nunca na linha de comando.
- **Sua rede continua privada.** As requisições simples e os dois navegadores recusam os endereços do seu computador e da sua rede local, mesmo quando um site redireciona para eles. Links clicados em uma aba aberta e scripts próprios não são verificados. Para ler suas próprias páginas locais, defina `BROWSER_SEARCH_ALLOW_LOCAL=1`.
- **Scripts próprios.** `cloak-script.mjs` limita as funções do navegador que um script pode usar, mas não o Node.js. Execute apenas scripts em que você confia.
- **Injeção de prompt.** Uma página web pode conter texto escrito para enganar um agente. Tenha cuidado com agentes que também podem agir sobre seus arquivos ou contas.
- **O Chromium do CloakBrowser é proprietário.** O uso é gratuito e a soma de verificação é conferida no download, mas o código-fonte não é público.

`bash scripts/audit.sh` verifica sua instalação.

## Referência

<details>
<summary id="install-without-npx-skills"><b>Instalar sem <code>npx skills</code></b></summary>

<br>

```bash
git clone https://github.com/Johell1NS/browser-search
cd browser-search
npm install
node -e "import('cloakbrowser').then(c => c.ensureBinary())"
```

Depois indique ao seu agente o arquivo `SKILL.md` e passe a ele o prompt de [Primeiros passos](#primeiros-passos).

</details>

<details>
<summary><b>Erro <code>Cannot find package 'cloakbrowser'</code></b></summary>

<br>

`npx skills add` copia os arquivos da skill, mas não instala os pacotes dela. Na pasta da skill, execute:

```bash
npm install
node -e "import('cloakbrowser').then(c => c.ensureBinary())"
bash scripts/check.sh
```

</details>

<details>
<summary><b>Configuração do SearXNG (obrigatória)</b></summary>

<br>

A saída JSON do SearXNG vem desativada por padrão e, sem ela, o script falha com `HTTP 403`. Em `settings.yml`:

```yaml
use_default_settings: true
server:
  secret_key: "<random>"   # ou defina SEARXNG_SECRET
  limiter: false           # instância local: o limiter bloquearia as requisições JSON do script
search:
  formats: [html, json]
```

Valkey/Redis não é necessário. Mais buscadores, tempos de suspensão e opções do contêiner estão em [docker/setup.md](../docker/setup.md).

</details>

<details>
<summary><b>Variáveis de ambiente</b></summary>

<br>

| Variável | Para que serve | Padrão |
|---|---|---|
| `SEARXNG_URL` | SearXNG em outro host ou porta (URL base ou `.../search`) | `http://127.0.0.1:8080` |
| `CAMOFOX_URL` | Camofox em outro host ou porta | `http://localhost:9377` |
| `CAMOFOX_API_KEY` | Execução de JavaScript, sessões e limpeza no Camofox | nenhum |
| `CAMOFOX_ADMIN_KEY` | Reinício do navegador dentro do Camofox | nenhum |
| `CAMOFOX_ACCESS_KEY` | Camofox iniciado com uma chave de acesso, que protege todas as rotas exceto `/health` | nenhum |
| `CAMOFOX_CONTAINER` | Contêiner a reiniciar durante um reparo (somente Camofox local) | `camofox-browser` |
| `BROWSER_SEARCH_ALLOW_LOCAL` | `1` permite que o agente abra as páginas do seu computador e da sua rede local | nenhum |

</details>

<details>
<summary><b>Por que o CloakBrowser continua na versão 0.6</b></summary>

<br>

A partir da 0.7, cada inicialização exige uma chave de licença, e a chave gratuita permite uma sessão por vez. A versão 0.6 com seu navegador gratuito (Chromium 146, 145 no macOS) não precisa de chave. É uma versão mais antiga, então proteções mais novas podem reconhecê-la com mais facilidade. A skill oculta o aviso "Update available", e `scripts/check.sh` avisa se houver uma versão mais nova instalada.

</details>

<details>
<summary><b>Por que uma skill e não um servidor MCP?</b></summary>

<br>

Um servidor MCP costuma colocar a descrição de todas as suas ferramentas no contexto do agente desde o início. Uma skill adiciona apenas o nome e uma breve descrição: as instruções completas são carregadas quando o agente precisa delas. Além disso, é texto simples que você pode ler e editar, sem outro servidor para manter em execução.

</details>

<details>
<summary><b>Arquivos para seu agente</b></summary>

<br>

| Arquivo | Conteúdo |
|---|---|
| [SKILL.md](../SKILL.md) | Regras, comandos e opções |
| [docker/setup.md](../docker/setup.md) | Instalação com Docker, diagnóstico e atualizações |
| [data/advanced-browsing-reference.md](../data/advanced-browsing-reference.md) | Capturas de tela, cliques, sessões, proxies |
| [scripts/check.sh](../scripts/check.sh) | Verificação geral, termina com o código 1 se algo não funciona |

Os comandos em `SKILL.md` começam com `exec`, como no OpenCode. Os outros agentes executam a parte `node ...` no próprio shell.

</details>

## Participe

[Abra uma issue](https://github.com/Johell1NS/browser-search/issues) para um bug ou um site que não funciona, pergunte nas [Discussions](https://github.com/Johell1NS/browser-search/discussions) ou envie um pull request. Novidades no [X](https://x.com/Johell1NS).

## Licença

[MIT](../LICENSE). SearXNG, Camofox e CloakBrowser têm suas próprias licenças.
