<p align="center">
  <img src="../img/logoMedium-browser-search.png" alt="browser-search logo" width="340">
</p>

<h1 align="center">browser-search</h1>

<p align="center">
  <b>AI 에이전트가 웹을 검색하고, 봇을 차단하는 많은 페이지를 포함해 찾은 페이지를 읽을 수 있게 해 줍니다.</b><br>
  무료, 셀프 호스팅, API 키 불필요.
</p>

<p align="center">
  <a href="https://github.com/Johell1NS/browser-search/releases"><img src="https://img.shields.io/github/v/release/Johell1NS/browser-search" alt="Release"></a>
  <a href="https://github.com/Johell1NS/browser-search/stargazers"><img src="https://img.shields.io/github/stars/Johell1NS/browser-search" alt="GitHub stars"></a>
  <a href="../LICENSE"><img src="https://img.shields.io/github/license/Johell1NS/browser-search" alt="License: MIT"></a>
  <a href="https://nodejs.org"><img src="https://img.shields.io/badge/node-%3E%3D20.19-brightgreen" alt="Node.js >=20.19"></a>
</p>

<p align="center">
  OpenCode, Claude Code, Cursor, GitHub Copilot, OpenClaw 등 스킬을 지원하는 에이전트에서 작동합니다.
</p>

<p align="center"><a href="../README.md">English</a> · <a href="README.zh-CN.md">简体中文</a> · <a href="README.es.md">Español</a> · <a href="README.ja.md">日本語</a> · <b>한국어</b> · <a href="README.pt-BR.md">Português (Brasil)</a> · <a href="README.fr.md">Français</a> · <a href="README.de.md">Deutsch</a> · <a href="README.ru.md">Русский</a> · <a href="README.ar.md">العربية</a> · <a href="README.hi.md">हिन्दी</a> · <a href="README.it.md">Italiano</a></p>

## 실제 동작 보기

<p align="center">
  <img src="../img/demo.gif" alt="데모: 에이전트가 The Odyssey의 IMDb 평점과 중고 RTX 4090 가격을 찾습니다. 단순 요청을 차단하는 페이지도 읽습니다" width="760">
</p>

<details>
<summary><b>페이지가 차단되었을 때 스크립트가 반환하는 내용</b></summary>

<br>

Britannica가 단순 요청을 거부하자, 스크립트가 같은 호출 안에서 브라우저로 페이지를 열었습니다:

```bash
node scripts/smart-extract.mjs "https://www.britannica.com/story/why-is-the-sky-blue"
```

```jsonc
// 실제 출력, 축약됨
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

이 명령을 직접 입력할 일은 없습니다. 질문을 하면 에이전트가 실행합니다.

</details>

⭐ **도움이 되셨나요? 별을 눌러 주시면 다른 사람들이 찾는 데 도움이 됩니다.**

## 빠른 시작

**Docker**, **Node.js**(`npx skills` 사용 시 22.20 이상, [git으로 클론](#install-without-npx-skills)하는 경우 20.19 이상), 약 5 GB의 디스크 공간이 필요합니다.

**1. 에이전트에 스킬을 추가합니다:**

```bash
npx skills add Johell1NS/browser-search
```

**2. 다음 내용을 에이전트에 붙여 넣으세요.** 에이전트가 시스템에 맞게 설정합니다:

```text
이 컴퓨터에 browser-search 스킬을 설정해 줘. 스킬로는 이미 설치되어 있으니, 폴더를 찾아 그곳에서 작업해 줘.

1. SKILL.md와 docker/setup.md를 읽어.
2. 스킬 폴더에서 `npm install`을 실행한 다음 `node -e "import('cloakbrowser').then(c => c.ensureBinary())"`를 실행해.
3. docker/setup.md의 설명대로 Docker로 SearXNG와 Camofox를 시작하되, 명령을 내 시스템에 맞게 조정해. 이미 실행 중이면 그것을 사용해. 포트는 127.0.0.1에만 공개하고, SearXNG의 settings.yml에서 JSON 출력을 켜.
4. CAMOFOX_API_KEY와 CAMOFOX_ADMIN_KEY에 쓸 무작위 값을 생성해. .env 파일로 컨테이너에 전달하고, 같은 값을 스크립트용 영구 환경 변수로 설정해. 값은 화면에 출력하지 마.
5. `bash scripts/check.sh`를 실행하고, 모든 검사를 통과할 때까지 보고된 문제를 고쳐.
6. 테스트해 봐: scripts/searxng/searxng.mjs로 검색하고, 결과 중 하나를 scripts/smart-extract.mjs로 읽은 다음, 어떻게 되었는지 알려 줘.

이미 있는 컨테이너를 변경하거나 삭제하기 전에 나에게 물어봐.
```

**3. 무엇이든 물어보세요:**

> PostgreSQL 논리적 복제의 현재 제한 사항을 웹에서 검색하고 출처를 밝혀 줘.

미리 만든 `docker-compose.yml`은 일부러 제공하지 않습니다. 에이전트가 가이드를 읽고 운영체제와 하드웨어에 맞는 환경을 구성합니다.

## 에이전트가 얻는 것

- **명령 하나로 어떤 페이지든 읽기.** 먼저 단순 요청을 보내고, 내용이 확실히 완전할 때만 그 결과를 사용합니다. 나머지 페이지는 Camofox로 열고, 읽지 못한 페이지는 CloakBrowser로 다시 시도하며, 에이전트가 판단할 필요가 없습니다.
- **웹 페이지 그 이상.** PDF, RSS와 Atom 피드, 사이트맵, JSON과 CSV 파일도 읽습니다. [HTTP 명세](https://www.rfc-editor.org/rfc/rfc9110.pdf) 194쪽도 한 번의 호출로 가져옵니다. 이미지를 찾아 저장해 에이전트가 볼 수 있게 할 수도 있습니다.
- **여러 검색 엔진을 한꺼번에.** SearXNG가 함께 조회하고, 여러 엔진에서 찾은 결과를 표시합니다. 일부 엔진이 실패하면 출력에 나타납니다.
- **깔끔한 텍스트.** 메뉴, 광고, 쿠키 배너는 가능한 한 제거되어 에이전트가 여기에 쓰는 토큰이 줄어듭니다.
- **필요한 줄만.** 에이전트는 페이지나 긴 PDF에서 단어를 찾아 그 단어가 들어 있는 줄만 받을 수 있습니다.
- **눈에 보이는 실패.** 계속 차단된 페이지는 이유와 함께 `ok: false`로 돌아오므로, 에이전트가 본문으로 착각하지 않습니다.
- **자동 복구.** 컴퓨터에서 Camofox나 SearXNG가 응답을 멈추면 스크립트가 다시 시작하고 작업을 이어 갑니다.
- **출처에 기반한 답변.** 스킬은 에이전트에게 먼저 검색하고, 여러 출처를 비교하고, 출처를 밝히도록 지시합니다. 지어낸 답변이 줄어들지만, 이를 완전히 막을 수 있는 도구는 없습니다.

## 작동 방식

```text
질문 → SearXNG(검색) → 단순 요청(브라우저 없음)
  → Camofox(브라우저가 필요한 경우) → CloakBrowser(차단된 경우만)
  → 출처가 있는 답변
```

| 도구 | 역할 | 실행 형태 |
|---|---|---|
| [SearXNG](https://github.com/searxng/searxng) | 여러 검색 엔진을 조회해 페이지를 찾음 | Docker, 포트 8080 |
| 단순 요청 | 텍스트 파일과 HTML만으로 내용이 완전한 페이지를 브라우저 없이 읽음 | Node.js, npm 패키지 [linkedom](https://github.com/WebReflection/linkedom) 사용 |
| [Camofox](https://github.com/jo-inc/camofox-browser) | 브라우저가 필요한 페이지를 항상 켜져 있는 Firefox 기반 브라우저로 읽음 | Docker, 포트 9377 |
| [CloakBrowser](https://github.com/CloakHQ/CloakBrowser) | 차단된 페이지를 스텔스 Chromium으로 다시 시도하며, 필요할 때만 시작됨 | npm 패키지 |

왜 브라우저가 두 개일까요? Camofox는 계속 열려 있으면서 대부분의 사이트를 처리합니다. CloakBrowser는 매번 처음부터 시작하지만, Camofox를 막는 일부 보호 장치를 통과합니다.

에이전트가 따르는 규칙은 [SKILL.md](../SKILL.md)에 있습니다. 일반 텍스트이므로 직접 수정할 수 있습니다.

## 비교

| | browser-search | 호스팅형 검색 및 스크래핑 API | 단순 페이지 가져오기 |
|---|---|---|---|
| 비용 | 무료, 내 하드웨어에서 실행 | 대개 사용량에 따라 과금 | 무료 |
| API 키 | 불필요 | 대개 필요 | 불필요 |
| JavaScript로 만든 페이지 | 지원 | 대개 지원 | 미지원 |
| 차단된 페이지 | 스텔스 브라우저로 재시도 | 서비스에 따라 다름 | 오류 반환 |
| 내 검색을 볼 수 있는 곳 | 검색 엔진과 사이트 | 서비스 제공업체도 포함 | 사이트 |
| 설치 | Docker, Node.js, 약 5 GB | 없음 | 없음 |

대규모로 스크래핑하거나 Docker를 실행할 수 없다면 호스팅형 API가 더 적합합니다.

## 한계

- **여전히 거부하는 사이트가 있습니다.** 가장 엄격한 보호 장치는 두 브라우저를 모두 막을 수 있습니다. 결과는 사이트와 IP 주소에 따라 달라집니다.
- **검색 엔진이 속도를 제한할 수 있습니다.** 정해진 할당량은 없지만, 쿼리를 너무 많이 보내는 주소는 일시 중단될 수 있습니다. 스크립트가 간격을 두고 보냅니다.
- **소셜 미디어는 지원하지 않습니다.** Instagram, Facebook, TikTok, LinkedIn, X, Reddit은 로그인을 요구하거나 봇을 차단합니다. 에이전트는 검색 결과에 보이는 내용만 사용합니다.
- **유료 콘텐츠와 로그인은 지원하지 않습니다.** 스킬은 이를 우회하지 않습니다.
- **다운로드는 거의 하지 않습니다.** 페이지와 텍스트 파일을 읽습니다. 저장하는 파일은 요청한 이미지, 스크린샷, PDF뿐입니다.

## 보안

- **로컬에서만 사용하세요.** Docker 포트는 `127.0.0.1`에만 공개하고, 키는 환경 변수나 `.env` 파일에 보관하며 명령줄에는 절대 쓰지 마세요.
- **내 네트워크는 비공개로 유지됩니다.** 단순 요청과 두 브라우저 모두 내 컴퓨터와 로컬 네트워크의 주소를 거부하며, 웹사이트가 그쪽으로 리디렉션해도 마찬가지입니다. 열린 탭에서 클릭한 링크와 사용자 스크립트는 검사하지 않습니다. 내 로컬 페이지를 읽으려면 `BROWSER_SEARCH_ALLOW_LOCAL=1`을 설정하세요.
- **사용자 스크립트.** `cloak-script.mjs`는 스크립트가 쓸 수 있는 브라우저 기능을 제한하지만 Node.js 자체는 제한하지 않습니다. 신뢰하는 스크립트만 실행하세요.
- **프롬프트 인젝션.** 웹 페이지에는 에이전트를 속이려고 쓴 텍스트가 있을 수 있습니다. 파일이나 계정까지 다룰 수 있는 에이전트는 주의해서 사용하세요.
- **CloakBrowser의 Chromium은 독점 소프트웨어입니다.** 무료로 사용할 수 있고 다운로드할 때 체크섬을 확인하지만, 소스 코드는 공개되어 있지 않습니다.

`bash scripts/audit.sh`로 설치 상태를 점검할 수 있습니다.

## 참고 자료

<details>
<summary id="install-without-npx-skills"><b><code>npx skills</code> 없이 설치하기</b></summary>

<br>

```bash
git clone https://github.com/Johell1NS/browser-search
cd browser-search
npm install
node -e "import('cloakbrowser').then(c => c.ensureBinary())"
```

그런 다음 에이전트에게 `SKILL.md`를 알려 주고 [빠른 시작](#빠른-시작)의 프롬프트를 전달하세요.

</details>

<details>
<summary><b>오류 <code>Cannot find package 'cloakbrowser'</code></b></summary>

<br>

`npx skills add`는 스킬의 파일을 복사하지만 패키지는 설치하지 않습니다. 스킬 폴더에서 다음을 실행하세요:

```bash
npm install
node -e "import('cloakbrowser').then(c => c.ensureBinary())"
bash scripts/check.sh
```

</details>

<details>
<summary><b>SearXNG 설정(필수)</b></summary>

<br>

SearXNG의 JSON 출력은 기본적으로 꺼져 있으며, 켜지 않으면 스크립트가 `HTTP 403`으로 실패합니다. `settings.yml`에서:

```yaml
use_default_settings: true
server:
  secret_key: "<random>"   # 또는 SEARXNG_SECRET 설정
  limiter: false           # 로컬 인스턴스: limiter가 스크립트의 JSON 요청을 차단함
search:
  formats: [html, json]
```

Valkey/Redis는 필요 없습니다. 추가 검색 엔진, 중단 시간, 컨테이너 옵션은 [docker/setup.md](../docker/setup.md)에 있습니다.

</details>

<details>
<summary><b>환경 변수</b></summary>

<br>

| 변수 | 용도 | 기본값 |
|---|---|---|
| `SEARXNG_URL` | 다른 호스트나 포트의 SearXNG(기본 URL 또는 `.../search`) | `http://127.0.0.1:8080` |
| `CAMOFOX_URL` | 다른 호스트나 포트의 Camofox | `http://localhost:9377` |
| `CAMOFOX_API_KEY` | Camofox의 JavaScript 실행, 세션, 정리 | 없음 |
| `CAMOFOX_ADMIN_KEY` | Camofox 내부 브라우저 재시작 | 없음 |
| `CAMOFOX_ACCESS_KEY` | 액세스 키로 시작한 Camofox로, `/health`를 제외한 모든 경로를 보호함 | 없음 |
| `CAMOFOX_CONTAINER` | 복구 중에 다시 시작할 컨테이너(로컬 Camofox만) | `camofox-browser` |
| `BROWSER_SEARCH_ALLOW_LOCAL` | `1`로 설정하면 에이전트가 내 컴퓨터와 로컬 네트워크의 페이지를 열 수 있음 | 없음 |

</details>

<details>
<summary><b>CloakBrowser를 0.6 버전으로 유지하는 이유</b></summary>

<br>

0.7부터는 실행할 때마다 라이선스 키가 필요하며, 무료 키는 한 번에 하나의 세션만 허용합니다. 0.6 버전과 무료 브라우저(Chromium 146, macOS에서는 145)는 키가 필요 없습니다. 오래된 빌드이므로 최신 보호 장치가 더 쉽게 알아볼 수 있습니다. 스킬은 "Update available" 알림을 숨기며, 더 새로운 버전이 설치되어 있으면 `scripts/check.sh`가 경고합니다.

</details>

<details>
<summary><b>왜 MCP 서버가 아니라 스킬인가요?</b></summary>

<br>

MCP 서버는 흔히 처음부터 모든 도구의 설명을 에이전트의 컨텍스트에 넣습니다. 스킬은 이름과 짧은 설명만 추가하고, 전체 지침은 에이전트가 필요로 할 때 불러옵니다. 또한 읽고 수정할 수 있는 일반 텍스트이며, 별도의 서버를 실행할 필요가 없습니다.

</details>

<details>
<summary><b>에이전트용 파일</b></summary>

<br>

| 파일 | 내용 |
|---|---|
| [SKILL.md](../SKILL.md) | 규칙, 명령, 옵션 |
| [docker/setup.md](../docker/setup.md) | Docker 설정, 진단, 업그레이드 |
| [data/advanced-browsing-reference.md](../data/advanced-browsing-reference.md) | 스크린샷, 클릭, 세션, 프록시 |
| [scripts/check.sh](../scripts/check.sh) | 상태 점검, 문제가 있으면 코드 1로 종료 |

`SKILL.md`의 명령은 OpenCode에서처럼 `exec`로 시작합니다. 다른 에이전트는 자체 셸 도구에서 `node ...` 부분을 실행합니다.

</details>

## 참여하기

버그나 작동하지 않는 사이트가 있으면 [이슈를 등록](https://github.com/Johell1NS/browser-search/issues)하고, 궁금한 점은 [Discussions](https://github.com/Johell1NS/browser-search/discussions)에서 물어보세요. 풀 리퀘스트도 환영합니다. 새 소식은 [X](https://x.com/Johell1NS)에서 전합니다.

## 라이선스

[MIT](../LICENSE). SearXNG, Camofox, CloakBrowser에는 각각 자체 라이선스가 있습니다.
