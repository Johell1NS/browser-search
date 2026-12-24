# browser-search

<p align="center">
  <img src="../img/logoLarge-browser-search.png" alt="browser-search logo" width="80%">
</p>

<p align="center">
  <a href="https://github.com/Johell1NS/browser-search/releases"><img src="https://img.shields.io/github/v/release/Johell1NS/browser-search" alt="Release"></a>
  <a href="https://github.com/Johell1NS/browser-search"><img src="https://img.shields.io/github/stars/Johell1NS/browser-search" alt="GitHub stars"></a>
  <a href="https://github.com/Johell1NS/browser-search/issues"><img src="https://img.shields.io/github/issues/Johell1NS/browser-search" alt="GitHub issues"></a>
  <a href="../LICENSE"><img src="https://img.shields.io/github/license/Johell1NS/browser-search" alt="License: MIT"></a>
  <a href="https://nodejs.org"><img src="https://img.shields.io/badge/node-%3E%3D20.19-brightgreen" alt="Node.js >=20.19"></a>
  <a href="https://github.com/Johell1NS/browser-search/discussions"><img src="https://img.shields.io/badge/Discussions-GitHub-333333?logo=github&logoColor=white" alt="Discussions"></a>
  <a href="https://x.com/Johell1NS"><img src="https://img.shields.io/badge/-Follow%20updates-333333?logo=x" alt="Follow updates"></a>
</p>

> **AIエージェントのためのスキル。** OpenCode、Claude Code、Cursor、OpenClawなど。SearXNGでウェブ検索、Camofoxでブラウジング、CloakBrowserで保護をバイパス。**幻覚防止設計。** すべてセルフホスト、無料、無制限。

## なぜ存在するのか

今日、ウェブを閲覧しようとするAIエージェントは、**バラクラバをかぶった泥棒**が警察学校に忍び込むようなものです。サイトの保護機能がそれをブロックし、挑戦し、拒否します。

👮 browser-searchは状況を逆転させます：あなたのエージェントは泥棒ではなくなり、**警察署長**になります。ぎこちないアクセス試行はもうありません。適切なツールを持っているからこそ、すべてのドアを通り抜けられます。SearXNGで検索、Camofoxでブラウジング、サイトが手強いときはCloakBrowser。

スキルは決定論的スクリプトの排他的使用を強制します。これにより、最も安価なモデルでも**幻覚が排除されます**。3つのツールは自然言語で説明されますが、実行は厳格です：モデルはコマンドを間違えることも出力を誤解することもできません。結果はすべてのクエリで**成功が保証されます**—スキルとその決定論的スクリプトがモデルを導き、答えを見つけるまでウェブをくまなく探します。

1. **[SearXNG](https://github.com/searxng/searxng)** — 検索フェーズのためのメタサーチエンジン（マルチソース、JSON）
2. **[Camofox](https://github.com/jo-inc/camofox-browser)** — 標準サイト向けのREST API経由で操作可能なブラウザ
3. **[CloakBrowser](https://github.com/cloakhq/cloakbrowser)** — アンチボット保護サイト向けのステルスブラウザ

典型的な流れ：エージェントは最初にSearXNGで検索し、次にCamofox（またはサイトが保護されている場合はCloakBrowser）で結果をブラウジングします。

## 利点

- **100%無料、セルフホスト、無制限。** APIキーの購入不要、サブスクリプション不要、レート制限なし。すべてあなたのマシン、Docker、npmで動作します。無制限の使用、ゼロコスト。

- **軽量、どこでも実行可能。** Raspberry Piで構築・テスト済み — そこで動作すれば、どこでも動作します。最小限のリソース消費、大規模なインフラストラクチャ不要、低電力ハードウェアで24時間365日稼働。

- **検索＋ブラウジングがワンキットに。** 手動統合は不要。検索とブラウジングは2つの異なるフェーズであり、両方ともカバーされています。

- **自動ナビゲーションエスカレーション。** CamofoxがCloudflare/Akamaiにブロックされた場合、エージェントは自動的にCloakBrowserに切り替えます。

- **スマートパフォーマンス。** 検索フェーズにはSearXNG（ミリ秒）。CamofoxとCloakBrowserは実際に必要なサイトのブラウジングにのみ使用されます。

- **自動エージェント選択。** AIエージェントが使用するツールを決定します：初期検索にSearXNG、ブラウジングにCamofox、保護されたサイトにCloakBrowser。人間の介入はゼロ。

- **幻覚防止設計。** スキルのディープリサーチモードは「まず検索、次に回答」のワークフローを強制します：エージェントはすべての事実主張をライブウェブソースに対して検証し、複数のソースを相互参照し、決して推測してはいけません。もう作り話はありません。

- **完全にカスタマイズ可能。** SKILL.mdはプレーンテキストです。コアルールの編集、独自ルールの追加、不要なものの削除が可能。自分のワークフロー、チーム、標準に合わせて調整できます。

- **ネイティブステルス。** CloakBrowserはCloudflare、Akamai、DataDome、Imperva、PerimeterX、DDoS-Guardのチャレンジを自動検出し、それらが解決されるのを待ってからコンテンツを抽出します。

- **任意のエージェントで動作。** SKILL.mdはOpenCode用に書かれていますが、ロジックはどのAIエージェントでも同じです。同じREADME、同じpackage.json、すべてがどこでも機能します。エージェントに、その環境用にスキルを変換するように依頼するだけです。

## なぜ違うのか

AIエージェント向けのほとんどのWebツールは壁の前で止まります：サイトがCloudflareやAkamaiのチャレンジを出すと、エラーを返してエージェントは諦めます。browser-searchは、その壁を突き抜けるために作られました。

- **1つのスキルで検索→閲覧→バイパス。** 手動統合なし、クエリごとのコストなし、購入するAPIキーもなし。
- **3段階のエスカレーション。** ミリ秒単位の高速検索にはSearXNG、標準サイトの約90%にはCamofox、サイトが強硬な場合はCloakBrowser — 自動的に、人間の介入なしで。
- **実証済みのアンチボット結果。** CloakBrowserは58のC++ソースレベルパッチを適用し、reCAPTCHA v3で0.9（人間レベル、サーバー検証済み）を記録。Cloudflare、Turnstile、DataDome、Akamai、Imperva、PerimeterX、DDoS-Guardを突破します — 他のツールが`blocked_by_challenge`を返すだけの場所で。
- **無料、プライベート、セルフホスト。** SearXNG、Camofox、CloakBrowserはすべてあなたのマシンで動作します。ゼロコスト、無制限、従量制なし。

他のツールが諦める場所でも、browser-searchは進み続けます。

## 🏆 最先端技術

これら3つのツールは、現在市場で入手可能な最先端を代表するものとして選ばれました。このようなスキルは進化するように設計されています：より良いツールが登場したら、SKILL.mdの数行を更新するだけで交換できます。🔄

⭐ **リポジトリにスターを付けてフォロー**すると、新しいツール、フローの改善、オーケストレーションの更新について最新情報を入手できます。🚀

## アーキテクチャ

```
┌─────────────────────────────────────────────────────────┐
│                    browser-search                        │
│                                                         │
│  ┌──────────────┐                                       │
│  │   検索        │                                       │
│  │               │                                       │
│  │  SearXNG      │  検索エンジン → URL                  │
│  │  (Docker)     │  JSON結果、高速                       │
│  │  :8080        │                                       │
│  └──────────────┘                                       │
│         │                                                │
│         │ 結果準備完了 → ブラウジングへ                   │
│         ↓                                                │
│  ┌─────────────────────────────────────┐                │
│  │          ブラウジング                │                │
│  │                                      │                │
│  │  ┌──────────────┐                   │                │
│  │  │   Camofox    │  ブラウザ+REST    │                │
│  │  │  (Docker)    │  JS、クリック、評価│                │
│  │  │  :9377       │                   │                │
│  │  └──────┬───────┘                   │                │
│  │         │                           │                │
│  │         │ ブロックされた場合        │                │
│  │         ↓                           │                │
│  │  ┌──────────────┐                   │                │
│  │  │ CloakBrowser │  ステルスChromium │                │
│  │  │   (npm)      │  アンチボット、プロキシ│             │
│  │  └──────────────┘                   │                │
│  └─────────────────────────────────────┘                │
└─────────────────────────────────────────────────────────┘
```

## 仕組み

### フェーズ1 — SearXNGで検索

`localhost:8080`でDockerコンテナ稼働。Google、Wikipedia、Bing、DuckDuckGoなどを同時にクエリするメタサーチエンジン。タイトル、スニペット、URLを含むJSON出力。

**例：**

```bash
node scripts/searxng/searxng.mjs search "largest llm benchmark 2026"
```

エージェントは訪問するURLのリストを取得し、サイトに応じてCamofoxとCloakBrowserのどちらでブラウジングするかを自律的に決定します。

### フェーズ2 — Camofoxでブラウジング

`localhost:9377`でDockerコンテナ稼働。REST APIを通じて完全なFirefoxブラウザを公開。エージェントはタブの作成、ナビゲーション、クリック、スクロール、任意のJavaScriptの実行、データの構造化が可能。

**含まれるもの：** MozillaのReadability.jsによるクリーンな記事抽出、ナビ、サイドバー、広告を除去（約70%のトークン節約）。

**主要コマンド：**

```bash
# Single-URL extraction (Readability.js, auto-fallback to snapshot)
node scripts/camofox/camofox.mjs readability "https://example.com"

# JavaScript evaluation
node scripts/camofox/camofox.mjs evaluate "https://example.com" "document.title"

# Accessibility snapshot
node scripts/camofox/camofox.mjs snapshot "https://example.com"
```

### フェーズ3 — CloakBrowserでブラウジング（Camofoxが不十分な場合）

Playwright + `cloakbrowser`ベースのnpmパッケージ。高度なフィンガープリンティングを備えたChromiumブラウザを起動し、Cloudflare、Akamai、DataDomeなどのアンチボットシステムをバイパス。待機とリトライを備えた自動チャレンジ検出。

**利用可能なスクリプト：**

- `cloak-fetch.mjs` — チャレンジ検出付きユニバーサルフェッチ
- `cloak-script.mjs` — カスタムPlaywrightスクリプト実行

**例：**

```bash
node scripts/cloak/cloak-fetch.mjs "https://protected-site.com"
node scripts/cloak/cloak-fetch.mjs "https://protected-site.com" --proxy socks5://... --geoip

# Markdown output (requires: pip install markitdown)
node scripts/cloak/cloak-fetch.mjs "https://example.com" --format markdown
```

> **バージョンについて:** browser-searchはCloakBrowser `^0.6.3`とPlaywright Core `1.64.1`を固定しています。CloakBrowser 0.6にはNode.js 20.19+または22.12+が必要です。このスキルはCloakBrowserの無料バイナリ（Chromium 146; macOSでは145）を使用し、ライセンスキーは不要です。ラッパーの更新（Linux arm64サポート、より安全なバイナリのダウンロード、永続プロファイルごとの安定したフィンガープリント、より信頼性の高いヒューマナイズ操作）もこれに適用されます。CloakBrowserを0.6より新しいバージョンに更新しないでください。0.7以降は起動のたびにライセンスキーが必要です（メールで取得できる無料キーは同時セッション1つまで。それ以上は有料のProプランが必要）。そのため、このスキルはCloakBrowserの「Update available」通知を非表示にし、新しいバージョンがインストールされている場合は`scripts/check.sh`が警告します。

## なぜCamofoxとCloakBrowserの両方なのか？

スピードとステルスはトレードオフの関係であり、適切なツールはサイトによって異なるからです。

**Camofox — 高速、構造化、永続的。**
CamofoxはCamoufox（C++レベルのFirefoxフォーク）をREST APIでラップし、常時ウォームなブラウザを提供します。約1〜3秒のコールドスタート後、すべてのリクエストはほぼ瞬時です。アクセシビリティスナップショットは生のHTMLより約90%小さく、安定した要素参照（e1、e2、...）により信頼性の高いインタラクションが可能です。高度なアンチボット保護を使用しない約90%のサイト（記事、ドキュメント、検索エンジン、標準的なWebページ）を処理します。

**CloakBrowser — ステルス、アンチボット、オンデマンド。**
CloakBrowserはリクエストごとに新しいChromiumインスタンスを起動します（毎回約1〜3秒の起動時間）。高度なフィンガープリンティング、プロキシサポート、地理位置情報、自動チャレンジ検出を使用して、Cloudflare、Akamai、DataDome、Imperva、PerimeterX、DDoS-Guardをバイパスします。Camofoxをブロックする約10%のサイトに対する最後の手段です。

**実世界の数値：**

| ツール | Cloudflare標準 | Cloudflare Turnstile | DataDome |
|---|---|---|---|
| **Camoufox**（Camofoxエンジン） | 最大 **~92%** [¹] | **~65-78%** [¹] | **60-75%** [¹] |
| **Playwright Stealth** | ~70-80% [¹] | ~40-55% [¹] | ~30-50% [¹] |

- **CloakBrowser**は**58のC++ソースレベルパッチ**を適用し、**0.9 reCAPTCHA v3**（人間レベル、サーバー検証済み）をスコアリングし、Cloudflare TurnstileやFingerprintJSを含むすべての主要なアンチボットテストに合格 [²]
- **Camofox**のコールドスタート：**約1〜3秒**（一度だけ、その後はウォームREST API経由でリクエストあたり約0ms）[³]
- **Playwright/Chromium**のコールドスタート：**約0.5〜6秒**（起動ごと、環境によって異なる）[⁴]

Camofoxが高速パスを処理し、CloakBrowserがエッジケースを処理します。両者でウェブ全体を隙間なくカバーします。エージェントがどちらを使用するかを決定します。

### ソース

¹ "Camoufox Vs Playwright Stealth: Complete Comparison & Alternatives (2026)" — [blog.send.win](https://blog.send.win/camoufox-vs-playwright-stealth-complete-comparison-alternatives-2026/)
² CloakBrowser README — [github.com/cloakhq/cloakbrowser](https://github.com/cloakhq/cloakbrowser)
³ camoufox-pi README (cold start comparison) — [github.com/MonsieurBarti/camoufox-pi](https://github.com/MonsieurBarti/camoufox-pi)
⁴ Playwright issue #4345 (launch time variability) — [github.com/microsoft/playwright/issues/4345](https://github.com/microsoft/playwright/issues/4345)

## インストール

### ステップ1 — スキルをインストール

1つのコマンドでAIエージェントにスキル定義をインストール：

```bash
npx skills add Johell1NS/browser-search
```

> **Required after `npx skills add`:** CloakBrowser is an npm dependency (`cloakbrowser` + `playwright-core`). The `skills` installer does **not** run `npm install` automatically. You must run it manually inside the skill directory:
>
> ```bash
> # Find your skill directory (OpenCode example):
> #   ~/.config/opencode/skills/browser-search
> #   or .agents/skills/browser-search  (project-local)
> cd ~/.config/opencode/skills/browser-search
> npm install
> node -e "import('cloakbrowser').then(c=>c.ensureBinary())"
> # Verify:
> bash scripts/check.sh
> ```
>
> Without this, SearXNG and Camofox (Docker) work, but `smart-extract` -> CloakBrowser (`--fallback` / `full-auto`) will fail with `ERR_MODULE_NOT_FOUND: Cannot find package 'cloakbrowser'`.

OpenCode、Claude Code、Cursor、GitHub Copilotなど、70以上のAIエージェントで動作します。

### ステップ2 — インフラをセットアップ

```bash
git clone https://github.com/Johell1NS/browser-search
cd browser-search
npm install
node -e "import('cloakbrowser').then(c=>c.ensureBinary())"
```

CloakBrowserはnpmでインストールされます。SearXNGとCamofoxは別々のDockerコンテナが必要です — スキルを使用する前にそれらが実行中であることを確認してください。

このREADMEをAIエージェントに渡せば、あなたの環境とプラットフォームに合わせた完全なインストールを行います。

browser-searchはプラットフォーム固有のdocker-composeファイルやインストールスクリプトを提供しません。あなたのAIエージェントが以下の参照情報を読み、OS、アーキテクチャ、環境に合わせて自動的にセットアップを適応させます。

**サービス概要：**

| サービス | 方法 | 参照 |
|---|---|---|
| SearXNG | Docker, `:8080` | [docs.searxng.org](https://docs.searxng.org/admin/installation-docker.html) |
| Camofox | Docker, `:9377` | [github.com/jo-inc/camofox-browser](https://github.com/jo-inc/camofox-browser) |
| CloakBrowser | npm (requires `npm install` in skill dir + `ensureBinary`) | `scripts/cloak/cloak-fetch.mjs` |

**SearXNG の設定（必須）**

SearXNG の標準インストールでは JSON 出力が**無効**ですが、スキルには必要です。無効のままだとスクリプトは `HTTP 403` で失敗します。SearXNG の `settings.yml`（公式 Docker 構成では `core-config` フォルダ）に次を設定してください:

```yaml
use_default_settings: true
server:
  secret_key: "<random>"   # or set SEARXNG_SECRET
  limiter: false           # local instance: the limiter would block the script's JSON requests
search:
  formats: [html, json]
```

- `use_default_settings: true` により、更新のたびにエンジンとデフォルト値が上流に追従します。エンジンを追加で有効にするには、`engines:` に `- name: seznam` と `disabled: false` のようなエントリを追加します。
- ローカルに限定してください: SearXNG を `127.0.0.1` にバインドします（`.env` の `SEARXNG_HOST=127.0.0.1`）。
- スキルに Valkey/Redis は**不要**です（SearXNG はリミッターにのみ使用し、リミッターは無効のままです）。
- SearXNG が `http://127.0.0.1:8080` にない場合は `SEARXNG_URL` を設定してください。

**AIエージェント向け — 以下のファイルを読んでください：**

| ファイル | 内容 |
|---|---|
| `SKILL.md` | 完全なスキル：コマンド、エスカレーション、トラブルシューティング |
| `scripts/cloak/cloak-fetch.mjs` | CloakBrowser CLIの使用法と全オプション |
| `scripts/setup.sh` | システム依存関係 |
| `scripts/check.sh` | インストール後検証 (いずれかのコンポーネントが動作しない場合は終了コード1) |
| `docker/setup.md` | Dockerセットアップのヒント |

**注意：** `SKILL.md`は**OpenCode**の構文（`exec`、`node scripts`）で書かれています。エージェントが異なる形式（Claude Code、Cursorなど）を使用する場合は、これを読んでスキルを使用する前にコマンドをエージェントの構文に変換してください。

## 環境変数

| 変数 | 必要な場面 | デフォルト |
|---|---|---|
| `SEARXNG_URL` | 別のホストまたはポートで動作するSearXNG（ベースURLまたは`.../search`） | `http://127.0.0.1:8080` |
| `CAMOFOX_API_KEY` | Camofoxのevaluate、session、cleanup | — |
| `CAMOFOX_ADMIN_KEY` | Camofoxのstopエンドポイント | — |
| `CAMOFOX_ACCESS_KEY` | `CAMOFOX_ACCESS_KEY`付きで起動したCamofox（`/health`以外のすべてのルートを保護） | — |
| `CAMOFOX_URL` | 別のホストまたはポートで動作するCamofox | `http://localhost:9377` |
| `CAMOFOX_CONTAINER` | 復旧時に再起動するコンテナ (ローカルのCamofoxのみ) | `camofox-browser` |

## このスキルがやらないこと

- **ソーシャルメディア。** Instagram、Facebook、TikTok、LinkedIn、Twitter/Xはログインが必要です。`browser-search`はそれらのブラウジングを試みません。
- **ファイルのダウンロード。** 読み取り専用です（明示的なスクリーンショットを除く）。
- **ペイウォールのバイパス。** 支払いやログインシステムを回避しません。

## セキュリティ

browser-searchには複数のセキュリティ強化レイヤーが含まれています：

### 内蔵保護機能

- **SSRF防止。** URLはナビゲーション前に検証されます — 内部IP（`127.x`、`10.x`、`192.168.x`、`169.254.x`）、クラウドメタデータエンドポイント、`.internal`/`.local` TLDはブロックされます。DNS解決もチェックされ、DNSリバインディング攻撃を防止します。
- **スクリプトサンドボックス。** カスタムスクリプト（`cloak-script.mjs`）はPlaywright APIサーフェスを制限するサンドボックスで実行されます（`page`、`browser`、`context`の許可されたメソッドのみアクセス可能）。注意：Node.js APIは引き続き利用可能です — 完全な分離には`vm.Context`が必要です。`--unsafe`を使用してサンドボックスとSSRF保護をバイパスします。
- **パストラバーサル保護。** `--script`のパスはスキルディレクトリ内にある必要があります。絶対パスと`../`を使ったトラバーサルはブロックされます。
- **レート制限。** デフォルトで毎分30リクエスト — 偶発的なDoSやアンチボットトリガーを防止します（`--no-rate-limit`で無効化）。
- **安全なファイル名。** スクリーンショットは予測可能なタイムスタンプの代わりにランダムなUUIDを使用します。
- **スタックトレース抑制。** エラー出力はデフォルトでスタックトレースを省略します。デバッグには`--verbose`を使用してください。

### ベストプラクティス

- **APIキー。** 環境変数（`$CAMOFOX_API_KEY`）またはDockerの`--env-file`を使用してください。コマンドラインにキーを貼り付けないでください — `ps aux`やシェル履歴に表示されます。
- **Dockerバインディング。** ポートマッピングには常に`127.0.0.1:`プレフィックスを使用してください（`-p 127.0.0.1:9377:9377`）。`0.0.0.0`に公開しないでください。
- **URLエンコーディング。** 決定論的スクリプトが内部的にエンコーディングを処理します。手動エスケープ不要。
- **バージョン固定。** 依存関係は正確なバージョン（`^`範囲なし）と`package-lock.json`を使用して再現可能なビルドを実現します。

### 監査

`bash scripts/audit.sh`を実行して、インストールのセキュリティ態勢を確認してください。

### 残留リスク

- **プロンプトインジェクション。** AIエージェントは悪意のあるアクションを実行するように騙される可能性があります。ツールは被害を軽減しますが、完全に侵害されたエージェントを防ぐことはできません。
- **サプライチェーン。** CloakBrowserは`cloakbrowser.dev`からChromiumバイナリをダウンロードします。バイナリはSHA-256で検証されますが、プロプライエタリです。
- **ブラウザ自動化。** ブラウザアクセスを持つツールには固有のリスクがあります。可能な場合は隔離された環境で実行してください。

## 参加する

browser-searchはオープンソースで無料です。役に立ったなら：

- ⭐ **リポジトリにスターを** — 他の人が見つけやすくなります
- 🐛 **Issueを開く** — バグ報告や機能提案
- 🔀 **PRを送信する** — 修正、改善、拡張
- 💬 **共有する** — チーム、Reddit、Twitter、Discordで
- 🧠 **適応させる** — フォークしてSKILL.mdを調整し、自分だけのものに

どんなに小さな貢献でも、これを作り上げていきます。

## FAQ

インストール、アーキテクチャ、設計上の決定、よくある問題については、[FAQ.md](../FAQ.md) を参照してください。

## ライセンス

MIT
