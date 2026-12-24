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

> **Навык для ИИ-агентов.** OpenCode, Claude Code, Cursor, OpenClaw и другие. Ищите в интернете с SearXNG, просматривайте сайты с Camofox, обходите защиту с CloakBrowser. **Защита от галлюцинаций.** Всё самостоятельно размещённое, бесплатное, без ограничений.

## Зачем это нужно

Сегодня ИИ-агент, пытающийся просматривать веб, похож на **вора в маске**, пробирающегося в полицейскую академию. Защита сайта блокирует его, бросает ему вызов, отвергает его.

👮 browser-search переворачивает ситуацию: ваш агент перестаёт быть вором и становится **начальником полиции**. Больше никаких неуклюжих попыток доступа. Он проходит через каждую дверь, потому что у него есть правильные инструменты. SearXNG для поиска, Camofox для просмотра, CloakBrowser когда игра становится жёсткой.

Навык обеспечивает исключительное использование детерминированных скриптов. Это **устраняет галлюцинации модели**, даже на самых дешёвых моделях. 3 инструмента описаны на естественном языке, но выполнение жёсткое: модель не может ни ошибиться в команде, ни неправильно интерпретировать вывод. Результат — **гарантированный успех каждого запроса**: навык и его детерминированные скрипты ведут модель, прочёсывая веб до тех пор, пока не будет найден ответ.

1. **[SearXNG](https://github.com/searxng/searxng)** — метапоисковая система для фазы поиска (мультиисточник, JSON)
2. **[Camofox](https://github.com/jo-inc/camofox-browser)** — браузер с доступом через REST API для стандартных сайтов
3. **[CloakBrowser](https://github.com/cloakhq/cloakbrowser)** — скрытый браузер для сайтов с антибот-защитой

Типичный поток: агент сначала ищет с помощью SearXNG, затем просматривает результаты с помощью Camofox (или CloakBrowser, если сайт защищён).

## Преимущества

- **100% бесплатно, самостоятельно размещено, без ограничений.** Никаких ключей API для покупки, никаких подписок, никаких ограничений скорости. Всё работает на вашей машине, Docker и npm. Неограниченное использование, нулевая стоимость.

- **Лёгкий, работает везде.** Создан и протестирован на Raspberry Pi — если работает там, работает везде. Минимальное потребление ресурсов, не требует тяжёлой инфраструктуры, работает 24/7 на маломощном оборудовании.

- **Поиск + просмотр в одном наборе.** Никакой ручной интеграции не требуется. Поиск и просмотр — это две разные фазы, обе охвачены.

- **Автоматическая эскалация навигации.** Если Camofox блокируется Cloudflare/Akamai, агент автоматически переключается на CloakBrowser.

- **Умная производительность.** SearXNG для фазы поиска (миллисекунды). Camofox и CloakBrowser используются только для просмотра сайтов, которые действительно в этом нуждаются.

- **Автоматический выбор агента.** ИИ-агент решает, какой инструмент использовать: SearXNG для начального поиска, Camofox для просмотра, CloakBrowser если сайт защищён. Нулевое вмешательство человека.

- **Защита от галлюцинаций.** Режим глубокого исследования навыка обеспечивает рабочий процесс "сначала поиск, потом ответ": агент должен проверять каждое фактическое утверждение по живым веб-источникам, перекрёстно ссылаться на несколько источников и никогда не угадывать. Больше никаких выдуманных ответов.

- **Полностью настраиваемый.** SKILL.md — это обычный текст. Вы можете редактировать основные правила, добавлять свои, удалять то, что вам не нужно. Адаптируйте его к своему рабочему процессу, своей команде, своим стандартам.

- **Встроенная скрытность.** CloakBrowser автоматически обнаруживает вызовы Cloudflare, Akamai, DataDome, Imperva, PerimeterX и DDoS-Guard и ожидает их решения перед извлечением контента.

- **Работает с любым агентом.** SKILL.md написан для OpenCode, но логика идентична для любого ИИ-агента. Тот же README, тот же package.json, всё работает везде. Просто попросите вашего агента преобразовать навык для своей среды.

## Почему это другое

Большинство веб-инструментов для ИИ-агентов останавливаются там, где начинается стена: когда сайт выдаёт челлендж Cloudflare или Akamai, они возвращают ошибку, и агент сдаётся. browser-search создан, чтобы пройти сквозь стену.

- **Поиск → просмотр → обход в одном навыке.** Без ручной интеграции, без платы за запрос, без покупки API-ключей.
- **Эскалация из трёх уровней.** SearXNG для поиска за миллисекунды, Camofox для ~90% стандартных сайтов, CloakBrowser, когда сайт играет жёстко — автоматически, без участия человека.
- **Доказанные анти-бот результаты.** CloakBrowser применяет 58 патчей на уровне исходного кода C++ и получает 0.9 на reCAPTCHA v3 (человеческий уровень, проверено на сервере), проходя Cloudflare, Turnstile, DataDome, Akamai, Imperva, PerimeterX и DDoS-Guard — там, где другие инструменты просто возвращают `blocked_by_challenge`.
- **Бесплатно, приватно, самохостинг.** SearXNG, Camofox и CloakBrowser работают на вашей машине. Ноль затрат, безлимитно, ничего не тарифицируется.

Где другие инструменты сдаются, browser-search продолжает идти.

## 🏆 Современный уровень

Эти три инструмента были выбраны, потому что они представляют современный уровень доступных сегодня решений. Такой навык создан для развития: когда появятся лучшие инструменты, достаточно обновить несколько строк в SKILL.md, чтобы заменить их. 🔄

⭐ **Поставьте звезду репозиторию и подпишитесь**, чтобы быть в курсе новых инструментов, улучшений потока и обновлений оркестрации. 🚀

## Архитектура

```
┌─────────────────────────────────────────────────────────┐
│                    browser-search                        │
│                                                         │
│  ┌──────────────┐                                       │
│  │    Поиск     │                                       │
│  │               │                                       │
│  │  SearXNG      │  поисковые системы → URL             │
│  │  (Docker)     │  JSON-результаты, быстро             │
│  │  :8080        │                                       │
│  └──────────────┘                                       │
│         │                                                │
│         │ результаты готовы → просмотр                    │
│         ↓                                                │
│  ┌─────────────────────────────────────┐                │
│  │          Просмотр                    │                │
│  │                                      │                │
│  │  ┌──────────────┐                   │                │
│  │  │   Camofox    │  браузер + REST   │                │
│  │  │  (Docker)    │  JS, клик, оценка │                │
│  │  │  :9377       │                   │                │
│  │  └──────┬───────┘                   │                │
│  │         │                           │                │
│  │         │ если заблокирован         │                │
│  │         ↓                           │                │
│  │  ┌──────────────┐                   │                │
│  │  │ CloakBrowser │  скрытый Chromium │                │
│  │  │   (npm)      │  антибот, прокси  │                │
│  │  └──────────────┘                   │                │
│  └─────────────────────────────────────┘                │
└─────────────────────────────────────────────────────────┘
```

## Как это работает

### Фаза 1 — Поиск с SearXNG

Docker-контейнер на `localhost:8080`. Метапоисковая система, которая одновременно запрашивает Google, Wikipedia, Bing, DuckDuckGo и многие другие. Вывод JSON с заголовками, фрагментами и URL.

**Пример:**

```bash
node scripts/searxng/searxng.mjs search "largest llm benchmark 2026"
```

Теперь у агента есть список URL для посещения, и он автономно решает, просматривать ли их с помощью Camofox или CloakBrowser в зависимости от сайта.

### Фаза 2 — Просмотр с Camofox

Docker-контейнер на `localhost:9377`. Предоставляет полный браузер Firefox через REST API. Агент может создавать вкладки, переходить по ссылкам, кликать, прокручивать, выполнять произвольный JavaScript и структурировать данные.

**Включает:** Readability.js от Mozilla для извлечения чистых статей, удаляя навигацию, боковую панель и рекламу (~70% экономии токенов).

**Основные команды:**

```bash
# Single-URL extraction (Readability.js, auto-fallback to snapshot)
node scripts/camofox/camofox.mjs readability "https://example.com"

# JavaScript evaluation
node scripts/camofox/camofox.mjs evaluate "https://example.com" "document.title"

# Accessibility snapshot
node scripts/camofox/camofox.mjs snapshot "https://example.com"
```

### Фаза 3 — Просмотр с CloakBrowser (когда Camofox недостаточно)

npm-пакет на основе Playwright + `cloakbrowser`. Запускает браузер Chromium с расширенной цифровой отпечаткой для обхода Cloudflare, Akamai, DataDome и других антибот-систем. Автоматическое обнаружение вызовов с ожиданием и повторной попыткой.

**Доступные скрипты:**

- `cloak-fetch.mjs` — универсальный fetch с обнаружением вызовов
- `cloak-script.mjs` — выполнение пользовательского скрипта Playwright

**Пример:**

```bash
node scripts/cloak/cloak-fetch.mjs "https://protected-site.com"
node scripts/cloak/cloak-fetch.mjs "https://protected-site.com" --proxy socks5://... --geoip

# Markdown output (requires: pip install markitdown)
node scripts/cloak/cloak-fetch.mjs "https://example.com" --format markdown
```

> **Примечание о версии:** browser-search закрепляет CloakBrowser `^0.6.3` и Playwright Core `1.64.1`. CloakBrowser 0.6 требует Node.js 20.19+ или 22.12+. Навык использует бесплатный бинарный файл CloakBrowser (Chromium 146; 145 в macOS), которому не нужен лицензионный ключ; обновления обёртки (поддержка Linux arm64, более безопасная загрузка бинарного файла, стабильный fingerprint для каждого постоянного профиля, более надёжные humanize-действия) действуют и для него. Не обновляйте CloakBrowser выше 0.6: начиная с 0.7 каждый запуск требует лицензионный ключ (бесплатный ключ, получаемый по e-mail, допускает одну одновременную сессию; для большего числа сессий нужен платный план Pro). Поэтому навык скрывает уведомление CloakBrowser «Update available», а `scripts/check.sh` предупреждает, если установлена более новая версия.

## Почему и Camofox, и CloakBrowser?

Потому что скорость и скрытность — это компромисс, и правильный инструмент зависит от сайта.

**Camofox — быстрый, структурированный, постоянный.**
Camofox оборачивает Camoufox (форк Firefox на уровне C++) в REST API с постоянно тёплым браузером. После холодного запуска ~1-3с каждый запрос происходит почти мгновенно. Его снимки доступности ~90% меньше необработанного HTML, со стабильными ссылками на элементы (e1, e2, ...) для надёжного взаимодействия. Он обрабатывает ~90% сайтов, которые не используют расширенную антибот-защиту: статьи, документы, поисковые системы, стандартные веб-страницы.

**CloakBrowser — скрытный, антибот, по требованию.**
CloakBrowser запускает новый экземпляр Chromium на каждый запрос (~1-3с запуска каждый раз). Он использует расширенную цифровую отпечатку, поддержку прокси, геолокацию и автоматическое обнаружение вызовов для обхода Cloudflare, Akamai, DataDome, Imperva, PerimeterX и DDoS-Guard. Это последнее средство для ~10% сайтов, которые блокируют Camofox.

**Реальные показатели:**

| Инструмент | Cloudflare стандартный | Cloudflare Turnstile | DataDome |
|---|---|---|---|
| **Camoufox** (движок Camofox) | до **~92%** [¹] | **~65-78%** [¹] | **60-75%** [¹] |
| **Playwright Stealth** | ~70-80% [¹] | ~40-55% [¹] | ~30-50% [¹] |

- **CloakBrowser** применяет **58 патчей на уровне исходного кода C++** и набирает **0.9 reCAPTCHA v3** (человеческий уровень, проверено сервером), проходя все основные антибот-тесты, включая Cloudflare Turnstile и FingerprintJS [²]
- **Camofox** холодный запуск: **~1-3с** (однократно, затем ~0мс на запрос через тёплый REST API) [³]
- **Playwright/Chromium** холодный запуск: **~0.5-6с** (каждый запуск, варьируется в зависимости от среды) [⁴]

Camofox обрабатывает быстрый путь. CloakBrowser обрабатывает крайние случаи. Вместе они покрывают весь интернет без пробелов. Агент решает, какой использовать.

### Источники

¹ "Camoufox Vs Playwright Stealth: Complete Comparison & Alternatives (2026)" — [blog.send.win](https://blog.send.win/camoufox-vs-playwright-stealth-complete-comparison-alternatives-2026/)
² CloakBrowser README — [github.com/cloakhq/cloakbrowser](https://github.com/cloakhq/cloakbrowser)
³ camoufox-pi README (cold start comparison) — [github.com/MonsieurBarti/camoufox-pi](https://github.com/MonsieurBarti/camoufox-pi)
⁴ Playwright issue #4345 (launch time variability) — [github.com/microsoft/playwright/issues/4345](https://github.com/microsoft/playwright/issues/4345)

## Установка

### Шаг 1 — Установка навыка

Установите определение навыка в вашего ИИ-агента одной командой:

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

Работает с более чем 70 ИИ-агентами, включая OpenCode, Claude Code, Cursor, GitHub Copilot и другие.

### Шаг 2 — Настройка инфраструктуры

```bash
git clone https://github.com/Johell1NS/browser-search
cd browser-search
npm install
node -e "import('cloakbrowser').then(c=>c.ensureBinary())"
```

CloakBrowser устанавливается через npm. SearXNG и Camofox требуют отдельных Docker-контейнеров — убедитесь, что они запущены перед использованием навыка.

Покажите этот README вашему ИИ-агенту для полной установки, адаптированной под вашу среду и платформу.

browser-search не предоставляет платформозависимых файлов docker-compose или скриптов установки. Ваш ИИ-агент читает указанные ниже ссылки и автоматически адаптирует настройку под вашу ОС, архитектуру и среду.

**Обзор сервисов:**

| Сервис | Как | Ссылка |
|---|---|---|
| SearXNG | Docker, `:8080` | [docs.searxng.org](https://docs.searxng.org/admin/installation-docker.html) |
| Camofox | Docker, `:9377` | [github.com/jo-inc/camofox-browser](https://github.com/jo-inc/camofox-browser) |
| CloakBrowser | npm (requires `npm install` in skill dir + `ensureBinary`) | `scripts/cloak/cloak-fetch.mjs` |

**Настройка SearXNG (обязательно)**

В стандартной установке SearXNG вывод JSON **отключён**, а навыку он нужен: без него скрипт завершается с ошибкой `HTTP 403`. В `settings.yml` SearXNG (папка `core-config` в официальной установке Docker) используйте:

```yaml
use_default_settings: true
server:
  secret_key: "<random>"   # or set SEARXNG_SECRET
  limiter: false           # local instance: the limiter would block the script's JSON requests
search:
  formats: [html, json]
```

- `use_default_settings: true` поддерживает движки и значения по умолчанию в соответствии с апстримом при каждом обновлении. Чтобы включить дополнительные движки, добавьте записи вроде `engines:` → `- name: seznam` с `disabled: false`.
- Держите его локальным: привяжите SearXNG к `127.0.0.1` (`SEARXNG_HOST=127.0.0.1` в `.env`).
- Навыку Valkey/Redis **не нужен** (SearXNG использует его только для лимитера, который остаётся выключенным).
- Если SearXNG находится не по адресу `http://127.0.0.1:8080`, задайте `SEARXNG_URL`.

**Для ИИ-агента — прочитайте эти файлы:**

| Файл | Что содержит |
|---|---|
| `SKILL.md` | Полный навык: команды, эскалация, устранение неполадок |
| `scripts/cloak/cloak-fetch.mjs` | Использование CLI CloakBrowser и все опции |
| `scripts/setup.sh` | Системные зависимости |
| `scripts/check.sh` | Проверка после установки (завершается с кодом 1, если какой-либо компонент не работает) |
| `docker/setup.md` | Советы по настройке Docker |

**Примечание:** `SKILL.md` написан для синтаксиса **OpenCode** (`exec`, `node scripts`). Если ваш агент использует другой формат (Claude Code, Cursor и т.д.), прочитайте его и преобразуйте команды в синтаксис вашего агента перед использованием навыка.

## Переменные окружения

| Переменная | Требуется для | По умолчанию |
|---|---|---|
| `SEARXNG_URL` | SearXNG на другом хосте или порту (базовый URL или `.../search`) | `http://127.0.0.1:8080` |
| `CAMOFOX_API_KEY` | evaluate, session, cleanup в Camofox | — |
| `CAMOFOX_ADMIN_KEY` | Точка остановки Camofox | — |
| `CAMOFOX_ACCESS_KEY` | Camofox, запущенный с `CAMOFOX_ACCESS_KEY` (защищает все маршруты, кроме `/health`) | — |
| `CAMOFOX_URL` | Camofox на другом хосте или порту | `http://localhost:9377` |
| `CAMOFOX_CONTAINER` | Контейнер, перезапускаемый при восстановлении (только локальный Camofox) | `camofox-browser` |

## ЧТО этот навык НЕ делает

- **Социальные сети.** Instagram, Facebook, TikTok, LinkedIn и Twitter/X требуют входа в систему. `browser-search` не пытается их просматривать.
- **Загрузка файлов.** Он только для чтения (за исключением явных скриншотов).
- **Обход платных стен.** Не обходит платёжные системы или системы входа.

## Безопасность

browser-search включает несколько уровней защиты:

### Встроенные защиты

- **Предотвращение SSRF.** URL-адреса проверяются перед навигацией — внутренние IP (`127.x`, `10.x`, `192.168.x`, `169.254.x`), конечные точки метаданных облака и TLD `.internal`/`.local` блокируются. Также проверяется разрешение DNS для предотвращения атак DNS rebinding.
- **Песочница скриптов.** Пользовательские скрипты (`cloak-script.mjs`) выполняются в песочнице, которая ограничивает поверхность API Playwright (доступны только разрешённые методы на `page`, `browser`, `context`). Примечание: Node.js API остаются доступными — для полной изоляции потребовался бы `vm.Context`. Используйте `--unsafe` для обхода песочницы и защиты SSRF.
- **Защита от path traversal.** Пути `--script` должны находиться в директории навыка. Абсолютные пути и обход с `../` блокируются.
- **Rate limiting.** 30 запросов/минута по умолчанию для предотвращения случайного DoS или срабатывания анти-бот систем (используйте `--no-rate-limit` для отключения).
- **Безопасные имена файлов.** Скриншоты используют случайные UUID вместо предсказуемых временных меток.
- **Подавление stack trace.** Вывод ошибок по умолчанию не содержит стек-трейсов. Используйте `--verbose` для отладки.

### Лучшие практики

- **Ключи API.** Используйте переменные окружения (`$CAMOFOX_API_KEY`) или `--env-file` для Docker. Никогда не вставляйте ключи в командную строку — они появляются в `ps aux` и истории shell.
- **Привязка Docker.** Всегда используйте префикс `127.0.0.1:` для проброса портов (`-p 127.0.0.1:9377:9377`). Никогда не открывайте на `0.0.0.0`.
- **Кодирование URL.** Детерминированные скрипты обрабатывают кодирование внутренне. Ручное экранирование не требуется.
- **Фиксация версий.** Зависимости используют точные версии (без диапазонов `^`) и `package-lock.json` для воспроизводимых сборок.

### Аудит

Запустите `bash scripts/audit.sh` для проверки безопасности вашей установки.

### Остаточные риски

- **Инжекция промптов.** ИИ-агент может быть обманут и выполнить вредоносные действия. Инструменты смягчают ущерб, но не могут предотвратить полностью скомпрометированного агента.
- **Цепочка поставок.** CloakBrowser загружает бинарный файл Chromium с `cloakbrowser.dev`. Бинарный файл проверяется через SHA-256, но является проприетарным.
- **Автоматизация браузера.** Любой инструмент с доступом к браузеру имеет неотъемлемые риски. Запускайте в изолированных средах, когда это возможно.

## Участвуйте

browser-search — это открытый исходный код и бесплатно. Если вы находите его полезным:

- ⭐ **Поставьте звезду репозиторию** — помогает другим найти его
- 🐛 **Откройте issue** — сообщите об ошибках или предложите функции
- 🔀 **Отправьте PR** — исправляйте, улучшайте, расширяйте
- 💬 **Поделитесь им** — с вашей командой, на Reddit, Twitter, Discord
- 🧠 **Адаптируйте его** — форкните, настройте SKILL.md, сделайте его своим

Каждый вклад, каким бы маленьким он ни был, делает это лучше.

## FAQ

См. [FAQ.md](../FAQ.md) с часто задаваемыми вопросами об установке, архитектуре, проектных решениях и распространённых проблемах.

## Лицензия

MIT
