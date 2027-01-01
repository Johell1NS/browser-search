<p align="center">
  <img src="../img/logoMedium-browser-search.png" alt="browser-search logo" width="340">
</p>

<h1 align="center">browser-search</h1>

<p align="center">
  <b>AIエージェントがウェブを検索し、見つけたページを読めるようにします。ボットをブロックする多くのページにも対応します。</b><br>
  無料、セルフホスト、APIキー不要。
</p>

<p align="center">
  <a href="https://github.com/Johell1NS/browser-search/releases"><img src="https://img.shields.io/github/v/release/Johell1NS/browser-search" alt="Release"></a>
  <a href="https://github.com/Johell1NS/browser-search/stargazers"><img src="https://img.shields.io/github/stars/Johell1NS/browser-search" alt="GitHub stars"></a>
  <a href="../LICENSE"><img src="https://img.shields.io/github/license/Johell1NS/browser-search" alt="License: MIT"></a>
  <a href="https://nodejs.org"><img src="https://img.shields.io/badge/node-%3E%3D20.19-brightgreen" alt="Node.js >=20.19"></a>
</p>

<p align="center">
  OpenCode、Claude Code、Cursor、GitHub Copilot、OpenClawなど、スキルに対応したエージェントで動作します。
</p>

<p align="center"><a href="../README.md">English</a> · <a href="README.zh-CN.md">简体中文</a> · <a href="README.es.md">Español</a> · <b>日本語</b> · <a href="README.ko.md">한국어</a> · <a href="README.pt-BR.md">Português (Brasil)</a> · <a href="README.fr.md">Français</a> · <a href="README.de.md">Deutsch</a> · <a href="README.ru.md">Русский</a> · <a href="README.ar.md">العربية</a> · <a href="README.hi.md">हिन्दी</a> · <a href="README.it.md">Italiano</a></p>

## 実際の動作

<p align="center">
  <img src="../img/demo.gif" alt="デモ：エージェントがThe OdysseyのIMDb評価と中古RTX 4090の価格を調べる様子。単純な取得をブロックするページも読み取ります" width="760">
</p>

<details>
<summary><b>ページがブロックされたときのスクリプトの出力</b></summary>

<br>

Britannicaが単純なリクエストを拒否したため、スクリプトは同じ呼び出しの中でページをブラウザで開きました：

```bash
node scripts/smart-extract.mjs "https://www.britannica.com/story/why-is-the-sky-blue"
```

```jsonc
// 実際の出力（短縮版）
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

これらのコマンドを自分で入力することはありません。質問をすれば、エージェントが実行します。

</details>

⭐ **お役に立ちましたか？スターを付けていただくと、ほかの人にも見つけてもらいやすくなります。**

## クイックスタート

必要なものは、**Docker**、**Node.js**（`npx skills`を使う場合は22.20以上、[gitでクローンする場合](#install-without-npx-skills)は20.19以上）、約5 GBのディスク容量です。

**1. スキルをエージェントに追加します：**

```bash
npx skills add Johell1NS/browser-search
```

**2. 次の文章をエージェントに貼り付けます。** エージェントがお使いのシステムに合わせてセットアップします：

```text
このコンピューターでbrowser-searchスキルをセットアップしてください。スキルとしてはすでにインストール済みです。フォルダーを見つけて、そこで作業してください。

1. SKILL.mdとdocker/setup.mdを読んでください。
2. スキルのフォルダーで`npm install`を実行し、続けて`node -e "import('cloakbrowser').then(c => c.ensureBinary())"`を実行してください。
3. docker/setup.mdの説明に従い、コマンドを私のシステムに合わせて調整しながら、SearXNGとCamofoxをDockerで起動してください。すでに動いている場合はそれを使ってください。ポートは127.0.0.1だけに公開し、SearXNGのsettings.ymlでJSON出力を有効にしてください。
4. CAMOFOX_API_KEYとCAMOFOX_ADMIN_KEYにランダムな値を生成してください。.envファイルでコンテナに渡し、同じ値をスクリプト用の永続的な環境変数にも設定してください。値は表示しないでください。
5. `bash scripts/check.sh`を実行し、すべてのチェックに合格するまで、報告された問題を修正してください。
6. 動作を確認してください。scripts/searxng/searxng.mjsで検索し、結果の1つをscripts/smart-extract.mjsで読み、どうだったかを教えてください。

既存のコンテナを変更または削除する前に、私に確認してください。
```

**3. 質問してみましょう：**

> PostgreSQLの論理レプリケーションの現在の制限をウェブで調べ、出典を示してください。

既製の`docker-compose.yml`は意図的に用意していません。エージェントがガイドを読み、お使いのOSとハードウェアに合った環境を構築します。

## エージェントができるようになること

- **1つのコマンドでどんなページも読む。** まず単純なリクエストを送り、確実に完全な場合だけその結果を使います。それ以外のページはCamofoxで開き、読めなかったものはCloakBrowserで再試行されます。エージェントが判断する必要はありません。
- **ウェブページだけではありません。** PDF、RSSとAtomのフィード、サイトマップ、JSONとCSVのファイルに対応します。[HTTP仕様書](https://www.rfc-editor.org/rfc/rfc9110.pdf)の194ページも1回の呼び出しで取得できます。画像を探して保存し、エージェントが見られるようにすることもできます。
- **多数の検索エンジンを同時に利用。** SearXNGがまとめて問い合わせ、複数のエンジンで見つかった結果に印を付けます。一部のエンジンが失敗した場合は、出力に表示されます。
- **すっきりしたテキスト。** メニュー、広告、Cookieバナーは可能な限り取り除かれるため、エージェントが余計なトークンを使わずに済みます。
- **必要な行だけ。** エージェントはページや長いPDFの中で言葉を検索し、それを含む行だけを受け取れます。
- **失敗がはっきりわかる。** ブロックされたままのページは`ok: false`と理由を返すため、エージェントが本文と取り違えることはありません。
- **自動修復。** お使いのコンピューターでCamofoxやSearXNGが応答しなくなると、スクリプトが再起動して処理を続けます。
- **出典に基づく回答。** スキルはエージェントに、まず検索し、複数の情報源を比較し、出典を示すよう指示します。これにより作り話の回答は減りますが、完全に防げるツールはありません。

## 仕組み

```text
質問 → SearXNG（検索）→ 単純なリクエスト（ブラウザなし）
  → Camofox（ブラウザが必要なとき）→ CloakBrowser（ブロック時のみ）
  → 出典付きの回答
```

| ツール | 役割 | 実行形態 |
|---|---|---|
| [SearXNG](https://github.com/searxng/searxng) | 多数の検索エンジンに問い合わせてページを探す | Docker、ポート8080 |
| 単純なリクエスト | テキストファイルと、HTMLだけで内容がそろっているページをブラウザなしで読む | Node.js（npmパッケージ[linkedom](https://github.com/WebReflection/linkedom)を使用） |
| [Camofox](https://github.com/jo-inc/camofox-browser) | ブラウザが必要なページを、常時起動しているFirefoxベースのブラウザで読む | Docker、ポート9377 |
| [CloakBrowser](https://github.com/CloakHQ/CloakBrowser) | ブロックされたページをステルスChromiumで再試行する（必要なときだけ起動） | npmパッケージ |

なぜブラウザが2つ必要なのでしょうか？Camofoxは開いたままで、ほとんどのサイトに対応します。CloakBrowserは毎回ゼロから起動しますが、Camofoxが止められる保護の一部を通過できます。

エージェントが従うルールは[SKILL.md](../SKILL.md)にあります。プレーンテキストなので、自由に編集できます。

## 比較

| | browser-search | ホスト型の検索・スクレイピングAPI | 単純なページ取得 |
|---|---|---|---|
| 費用 | 無料（自分のハードウェア） | 通常は従量課金 | 無料 |
| APIキー | 不要 | 通常は必要 | 不要 |
| JavaScriptで作られたページ | 対応 | 通常は対応 | 非対応 |
| ブロックされたページ | ステルスブラウザで再試行 | サービスによる | エラーを返す |
| 検索内容を見られる相手 | 検索エンジンとサイト | 提供事業者も | サイト |
| セットアップ | Docker、Node.js、約5 GB | なし | なし |

大規模にスクレイピングする場合やDockerを使えない場合は、ホスト型APIのほうが適しています。

## 制限

- **それでも拒否するサイトがあります。** 最も厳しい保護は両方のブラウザを止めることがあります。結果はサイトとお使いのIPアドレスによって変わります。
- **検索エンジンに制限されることがあります。** 決まった上限はありませんが、問い合わせが多すぎるアドレスは一時停止されることがあります。スクリプトは間隔を空けて問い合わせます。
- **ソーシャルメディアは対象外です。** Instagram、Facebook、TikTok、LinkedIn、X、Redditはログインを求めるか、ボットをブロックします。エージェントは検索結果に表示される内容だけを使います。
- **有料コンテンツやログインは対象外です。** スキルがそれらを回避することはありません。
- **ダウンロードはほとんどしません。** ページとテキストファイルを読みます。保存するファイルは、依頼された画像、スクリーンショット、PDFだけです。

## セキュリティ

- **ローカルで使ってください。** Dockerのポートは`127.0.0.1`だけに公開し、キーは環境変数か`.env`ファイルに保管して、コマンドラインには決して書かないでください。
- **ネットワークは非公開のままです。** 単純なリクエストも両方のブラウザも、お使いのコンピューターやローカルネットワークのアドレスを拒否します。ウェブサイトからリダイレクトされた場合も同様です。開いているタブでクリックしたリンクと独自スクリプトは確認されません。自分のローカルページを読むには、`BROWSER_SEARCH_ALLOW_LOCAL=1`を設定してください。
- **独自スクリプト。** `cloak-script.mjs`はスクリプトが使えるブラウザ機能を制限しますが、Node.js自体は制限しません。信頼できるスクリプトだけを実行してください。
- **プロンプトインジェクション。** ウェブページには、エージェントを惑わすために書かれた文章が含まれていることがあります。ファイルやアカウントも操作できるエージェントでは注意してください。
- **CloakBrowserのChromiumはプロプライエタリです。** 無料で使え、ダウンロード時にチェックサムが検証されますが、ソースコードは公開されていません。

`bash scripts/audit.sh`でインストール状態を確認できます。

## リファレンス

<details>
<summary id="install-without-npx-skills"><b><code>npx skills</code>を使わずにインストールする</b></summary>

<br>

```bash
git clone https://github.com/Johell1NS/browser-search
cd browser-search
npm install
node -e "import('cloakbrowser').then(c => c.ensureBinary())"
```

その後、エージェントに`SKILL.md`を示し、[クイックスタート](#クイックスタート)のプロンプトを渡してください。

</details>

<details>
<summary><b>エラー <code>Cannot find package 'cloakbrowser'</code></b></summary>

<br>

`npx skills add`はスキルのファイルをコピーしますが、パッケージはインストールしません。スキルのフォルダーで次を実行してください：

```bash
npm install
node -e "import('cloakbrowser').then(c => c.ensureBinary())"
bash scripts/check.sh
```

</details>

<details>
<summary><b>SearXNGの設定（必須）</b></summary>

<br>

SearXNGのJSON出力は初期状態では無効で、有効にしないとスクリプトは`HTTP 403`で失敗します。`settings.yml`に次のように記述します：

```yaml
use_default_settings: true
server:
  secret_key: "<random>"   # または SEARXNG_SECRET を設定
  limiter: false           # ローカルインスタンス：limiterがスクリプトのJSONリクエストをブロックするため
search:
  formats: [html, json]
```

Valkey/Redisは不要です。検索エンジンの追加、停止時間、コンテナのオプションは[docker/setup.md](../docker/setup.md)にあります。

</details>

<details>
<summary><b>環境変数</b></summary>

<br>

| 変数 | 用途 | 既定値 |
|---|---|---|
| `SEARXNG_URL` | 別のホストやポートで動くSearXNG（ベースURLまたは`.../search`） | `http://127.0.0.1:8080` |
| `CAMOFOX_URL` | 別のホストやポートで動くCamofox | `http://localhost:9377` |
| `CAMOFOX_API_KEY` | CamofoxでのJavaScript実行、セッション、クリーンアップ | なし |
| `CAMOFOX_ADMIN_KEY` | Camofox内のブラウザの再起動 | なし |
| `CAMOFOX_ACCESS_KEY` | アクセスキー付きで起動したCamofox（`/health`以外のすべてのルートを保護） | なし |
| `CAMOFOX_CONTAINER` | 修復時に再起動するコンテナ（ローカルのCamofoxのみ） | `camofox-browser` |
| `BROWSER_SEARCH_ALLOW_LOCAL` | `1`にすると、お使いのコンピューターとローカルネットワークのページをエージェントが開けるようになります | なし |

</details>

<details>
<summary><b>CloakBrowserをバージョン0.6のままにしている理由</b></summary>

<br>

0.7以降は起動のたびにライセンスキーが必要で、無料キーでは同時に1セッションしか使えません。バージョン0.6と付属の無料ブラウザ（Chromium 146、macOSでは145）にはキーが不要です。古いビルドのため、新しい保護には見破られやすい場合があります。スキルは"Update available"の通知を非表示にし、新しいバージョンがインストールされている場合は`scripts/check.sh`が警告します。

</details>

<details>
<summary><b>なぜMCPサーバーではなくスキルなのですか？</b></summary>

<br>

MCPサーバーは多くの場合、すべてのツールの説明を最初からエージェントのコンテキストに入れます。スキルが加えるのは名前と短い説明だけで、詳しい手順はエージェントが必要としたときに読み込まれます。また、読んで編集できるプレーンテキストなので、追加のサーバーを動かす必要もありません。

</details>

<details>
<summary><b>エージェント用のファイル</b></summary>

<br>

| ファイル | 内容 |
|---|---|
| [SKILL.md](../SKILL.md) | ルール、コマンド、オプション |
| [docker/setup.md](../docker/setup.md) | Dockerのセットアップ、診断、アップグレード |
| [data/advanced-browsing-reference.md](../data/advanced-browsing-reference.md) | スクリーンショット、クリック、セッション、プロキシ |
| [scripts/check.sh](../scripts/check.sh) | 動作チェック。問題があると終了コード1を返す |

`SKILL.md`のコマンドは、OpenCodeに合わせて`exec`で始まります。ほかのエージェントは、`node ...`の部分を自身のシェルツールで実行します。

</details>

## 参加する

不具合や動作しないサイトがあれば[issueを作成](https://github.com/Johell1NS/browser-search/issues)してください。質問は[Discussions](https://github.com/Johell1NS/browser-search/discussions)へどうぞ。プルリクエストも歓迎します。最新情報は[X](https://x.com/Johell1NS)で発信しています。

## ライセンス

[MIT](../LICENSE)。SearXNG、Camofox、CloakBrowserにはそれぞれ独自のライセンスがあります。
