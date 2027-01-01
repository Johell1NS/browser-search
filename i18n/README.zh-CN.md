<p align="center">
  <img src="../img/logoMedium-browser-search.png" alt="browser-search logo" width="340">
</p>

<h1 align="center">browser-search</h1>

<p align="center">
  <b>让你的 AI 代理搜索网页并阅读找到的页面，包括许多会拦截机器人的页面。</b><br>
  免费，自托管，无需 API 密钥。
</p>

<p align="center">
  <a href="https://github.com/Johell1NS/browser-search/releases"><img src="https://img.shields.io/github/v/release/Johell1NS/browser-search" alt="Release"></a>
  <a href="https://github.com/Johell1NS/browser-search/stargazers"><img src="https://img.shields.io/github/stars/Johell1NS/browser-search" alt="GitHub stars"></a>
  <a href="../LICENSE"><img src="https://img.shields.io/github/license/Johell1NS/browser-search" alt="License: MIT"></a>
  <a href="https://nodejs.org"><img src="https://img.shields.io/badge/node-%3E%3D20.19-brightgreen" alt="Node.js >=20.19"></a>
</p>

<p align="center">
  适用于 OpenCode、Claude Code、Cursor、GitHub Copilot、OpenClaw 以及其他支持技能（skills）的代理。
</p>

<p align="center"><a href="../README.md">English</a> · <b>简体中文</b> · <a href="README.es.md">Español</a> · <a href="README.ja.md">日本語</a> · <a href="README.ko.md">한국어</a> · <a href="README.pt-BR.md">Português (Brasil)</a> · <a href="README.fr.md">Français</a> · <a href="README.de.md">Deutsch</a> · <a href="README.ru.md">Русский</a> · <a href="README.ar.md">العربية</a> · <a href="README.hi.md">हिन्दी</a> · <a href="README.it.md">Italiano</a></p>

## 实际效果

<p align="center">
  <img src="../img/demo.gif" alt="演示：代理查到 The Odyssey 的 IMDb 评分和二手 RTX 4090 的价格，包括从会拦截简单抓取的页面中读取" width="760">
</p>

<details>
<summary><b>页面被拦截时脚本返回的内容</b></summary>

<br>

Britannica 拒绝了简单请求，于是脚本在同一次调用中用浏览器打开了页面：

```bash
node scripts/smart-extract.mjs "https://www.britannica.com/story/why-is-the-sky-blue"
```

```jsonc
// 真实输出，已缩短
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

这些命令不需要你输入：你提出问题，由代理来执行。

</details>

⭐ **对你有用吗？点一颗星，帮助更多人找到它。**

## 快速开始

你需要 **Docker**、**Node.js**（使用 `npx skills` 需要 22.20 或更高版本，[通过 git 克隆](#install-without-npx-skills)则需要 20.19 或更高版本）以及约 5 GB 磁盘空间。

**1. 将技能添加到你的代理：**

```bash
npx skills add Johell1NS/browser-search
```

**2. 把下面的内容粘贴给你的代理**，它会根据你的系统调整安装：

```text
请在这台电脑上配置 browser-search 技能。它已经作为技能安装好了：找到它的文件夹，并在那里操作。

1. 阅读 SKILL.md 和 docker/setup.md。
2. 在技能文件夹中运行 `npm install`，然后运行 `node -e "import('cloakbrowser').then(c => c.ensureBinary())"`。
3. 按照 docker/setup.md 的说明用 Docker 启动 SearXNG 和 Camofox，并根据我的系统调整命令。如果它们已经在运行，就直接使用。端口只发布到 127.0.0.1，并在 SearXNG 的 settings.yml 中启用 JSON 输出。
4. 为 CAMOFOX_API_KEY 和 CAMOFOX_ADMIN_KEY 生成随机值。通过 .env 文件传给容器，并把相同的值设置为脚本使用的永久环境变量。不要把它们显示出来。
5. 运行 `bash scripts/check.sh`，修复它报告的问题，直到所有检查通过。
6. 测试一下：用 scripts/searxng/searxng.mjs 搜索一次，用 scripts/smart-extract.mjs 阅读其中一个结果，然后告诉我情况如何。

在修改或删除已有的容器之前，先问我。
```

**3. 提个问题：**

> 在网上搜索 PostgreSQL 逻辑复制目前的限制，并注明来源。

我们特意不提供现成的 `docker-compose.yml`：你的代理会阅读指南，并搭建适合你的操作系统和硬件的环境。

## 你的代理能得到什么

- **一条命令读取任何页面。** 先发送一个简单请求，只有在确定内容完整时才采用它的结果。其他页面由 Camofox 打开，它读不了的再用 CloakBrowser 重试，代理无需做任何决定。
- **不只是网页。** 支持 PDF、RSS 和 Atom 订阅源、站点地图、JSON 和 CSV 文件。[HTTP 规范](https://www.rfc-editor.org/rfc/rfc9110.pdf)的 194 页内容只需一次调用即可取回。还可以查找图片并保存，供代理查看。
- **同时使用多个搜索引擎。** SearXNG 会一起查询它们，并标出被多个引擎找到的结果。如果有引擎失败，输出中会说明。
- **干净的文本。** 尽可能去除菜单、广告和 Cookie 横幅，让代理少在这些内容上花费 token。
- **只取需要的行。** 代理可以在页面或很长的 PDF 中查找某些词，只拿到包含这些词的行。
- **失败清晰可见。** 始终被拦截的页面会返回 `ok: false` 和原因，代理不会把它误当作正文。
- **自动修复。** 如果你电脑上的 Camofox 或 SearXNG 停止响应，脚本会重启它们并继续工作。
- **基于来源的回答。** 技能要求代理先搜索、比较多个来源并注明出处。这能减少编造的回答，但没有任何工具能完全杜绝。

## 工作原理

```text
问题 → SearXNG（搜索）→ 简单请求（不用浏览器）
  → Camofox（需要浏览器时）→ CloakBrowser（仅在被拦截时）
  → 附来源的回答
```

| 工具 | 作用 | 运行方式 |
|---|---|---|
| [SearXNG](https://github.com/searxng/searxng) | 通过查询多个搜索引擎来查找页面 | Docker，端口 8080 |
| 简单请求 | 不用浏览器，读取文本文件和 HTML 本身已完整的页面 | Node.js，使用 npm 包 [linkedom](https://github.com/WebReflection/linkedom) |
| [Camofox](https://github.com/jo-inc/camofox-browser) | 用一个始终运行的、基于 Firefox 的浏览器读取需要浏览器的页面 | Docker，端口 9377 |
| [CloakBrowser](https://github.com/CloakHQ/CloakBrowser) | 用隐身 Chromium 重试被拦截的页面，仅在需要时启动 | npm 包 |

为什么要用两个浏览器？Camofox 一直开着，能处理大多数网站。CloakBrowser 每次都从头启动，但能通过一些会挡住 Camofox 的防护。

代理遵循的规则写在 [SKILL.md](../SKILL.md) 中：纯文本，可以自行修改。

## 对比

| | browser-search | 托管的搜索和抓取 API | 简单的页面抓取 |
|---|---|---|---|
| 费用 | 免费，使用你自己的硬件 | 通常按用量付费 | 免费 |
| API 密钥 | 不需要 | 通常需要 | 不需要 |
| 用 JavaScript 构建的页面 | 支持 | 通常支持 | 不支持 |
| 被拦截的页面 | 用隐身浏览器重试 | 取决于服务 | 返回错误 |
| 谁能看到你的搜索 | 搜索引擎和网站 | 还有服务提供商 | 网站 |
| 安装 | Docker、Node.js、约 5 GB | 无 | 无 |

如果你需要大规模抓取，或无法运行 Docker，托管 API 更合适。

## 局限

- **有些网站仍然会拒绝。** 最严格的防护可能同时挡住两个浏览器。结果取决于网站和你的 IP 地址。
- **搜索引擎可能会限制你。** 没有固定配额，但它们可能会暂停发送过多查询的地址。脚本会拉开查询之间的间隔。
- **不支持社交媒体。** Instagram、Facebook、TikTok、LinkedIn、X 和 Reddit 需要登录或会拦截机器人。代理只使用搜索结果中显示的内容。
- **不绕过付费墙和登录。** 技能不会规避它们。
- **几乎不下载文件。** 它读取网页和文本文件。为你保存的文件只有你要求的图片、截图和 PDF。

## 安全

- **只在本地使用。** Docker 端口只发布到 `127.0.0.1`，密钥保存在环境变量或 `.env` 文件中，切勿写在命令行里。
- **你的网络保持私密。** 简单请求和两个浏览器都会拒绝访问你的电脑和本地网络的地址，即使是网站重定向过去的也一样。在已打开的标签页中点击的链接和自定义脚本不受检查。如需读取你自己的本地页面，请设置 `BROWSER_SEARCH_ALLOW_LOCAL=1`。
- **自定义脚本。** `cloak-script.mjs` 会限制脚本可以使用的浏览器功能，但不限制 Node.js 本身。只运行你信任的脚本。
- **提示词注入。** 网页可能包含专门用来误导代理的文字。对于还能操作你的文件或账户的代理，请格外小心。
- **CloakBrowser 的 Chromium 是专有软件。** 它可以免费使用，下载时会验证校验和，但源代码不公开。

`bash scripts/audit.sh` 会检查你的安装。

## 参考

<details>
<summary id="install-without-npx-skills"><b>不使用 <code>npx skills</code> 安装</b></summary>

<br>

```bash
git clone https://github.com/Johell1NS/browser-search
cd browser-search
npm install
node -e "import('cloakbrowser').then(c => c.ensureBinary())"
```

然后让你的代理读取 `SKILL.md`，并把[快速开始](#快速开始)中的提示词交给它。

</details>

<details>
<summary><b>错误 <code>Cannot find package 'cloakbrowser'</code></b></summary>

<br>

`npx skills add` 只复制技能的文件，不会安装它的依赖包。请在技能文件夹中运行：

```bash
npm install
node -e "import('cloakbrowser').then(c => c.ensureBinary())"
bash scripts/check.sh
```

</details>

<details>
<summary><b>SearXNG 配置（必需）</b></summary>

<br>

SearXNG 的 JSON 输出默认关闭，不开启的话脚本会因 `HTTP 403` 失败。在 `settings.yml` 中：

```yaml
use_default_settings: true
server:
  secret_key: "<random>"   # 或设置 SEARXNG_SECRET
  limiter: false           # 本地实例：limiter 会拦截脚本的 JSON 请求
search:
  formats: [html, json]
```

不需要 Valkey/Redis。更多搜索引擎、暂停时长和容器选项见 [docker/setup.md](../docker/setup.md)。

</details>

<details>
<summary><b>环境变量</b></summary>

<br>

| 变量 | 用途 | 默认值 |
|---|---|---|
| `SEARXNG_URL` | 位于其他主机或端口的 SearXNG（基础 URL 或 `.../search`） | `http://127.0.0.1:8080` |
| `CAMOFOX_URL` | 位于其他主机或端口的 Camofox | `http://localhost:9377` |
| `CAMOFOX_API_KEY` | Camofox 中的 JavaScript 执行、会话和清理 | 无 |
| `CAMOFOX_ADMIN_KEY` | 重启 Camofox 内部的浏览器 | 无 |
| `CAMOFOX_ACCESS_KEY` | 使用访问密钥启动的 Camofox，该密钥保护除 `/health` 以外的所有路由 | 无 |
| `CAMOFOX_CONTAINER` | 修复时要重启的容器（仅限本地 Camofox） | `camofox-browser` |
| `BROWSER_SEARCH_ALLOW_LOCAL` | 设为 `1` 时，代理可以打开你的电脑和本地网络中的页面 | 无 |

</details>

<details>
<summary><b>为什么 CloakBrowser 停留在 0.6 版本</b></summary>

<br>

从 0.7 开始，每次启动都需要许可证密钥，而免费密钥同一时间只允许一个会话。0.6 版本及其免费浏览器（Chromium 146，macOS 上为 145）不需要密钥。它是较旧的版本，因此较新的防护可能更容易识别它。技能会隐藏 "Update available" 提示，如果安装了更新的版本，`scripts/check.sh` 会提醒你。

</details>

<details>
<summary><b>为什么是技能，而不是 MCP 服务器？</b></summary>

<br>

MCP 服务器往往从一开始就把所有工具的说明放进代理的上下文。技能只加入名称和一段简短描述：完整的说明在代理需要时才会加载。它还是可以阅读和修改的纯文本，不需要额外运行服务器。

</details>

<details>
<summary><b>供代理使用的文件</b></summary>

<br>

| 文件 | 内容 |
|---|---|
| [SKILL.md](../SKILL.md) | 规则、命令和选项 |
| [docker/setup.md](../docker/setup.md) | Docker 安装、诊断和升级 |
| [data/advanced-browsing-reference.md](../data/advanced-browsing-reference.md) | 截图、点击、会话、代理服务器 |
| [scripts/check.sh](../scripts/check.sh) | 健康检查，如有问题则以代码 1 退出 |

`SKILL.md` 中的命令以 `exec` 开头，与 OpenCode 的写法一致。其他代理在自己的 shell 工具中运行 `node ...` 部分即可。

</details>

## 参与其中

遇到错误或无法使用的网站，请[提交 issue](https://github.com/Johell1NS/browser-search/issues)；有疑问可以在 [Discussions](https://github.com/Johell1NS/browser-search/discussions) 中提问；也欢迎发送 pull request。最新动态见 [X](https://x.com/Johell1NS)。

## 许可证

[MIT](../LICENSE)。SearXNG、Camofox 和 CloakBrowser 各有自己的许可证。
