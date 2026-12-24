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

> **Una skill para agentes de IA.** OpenCode, Claude Code, Cursor, OpenClaw y más. Busca en la web con SearXNG, navega con Camofox, evade protecciones con CloakBrowser. **Antialucinación por diseño.** Todo autoalojado, gratuito, sin límites.

## Por qué existe

Hoy en día, un agente de IA que intenta navegar la web es como un **ladrón con pasamontañas** merodeando en una academia de policía. Las protecciones del sitio lo bloquean, lo desafían, lo rechazan.

👮 browser-search da la vuelta a la situación: tu agente deja de ser el ladrón y se convierte en el **jefe de policía**. No más intentos torpes de acceso. Atraviesa cada puerta porque tiene las herramientas adecuadas. SearXNG para buscar, Camofox para navegar, CloakBrowser cuando el juego se pone difícil.

La skill impone el uso exclusivo de scripts deterministas. Esto **elimina las alucinaciones del modelo**, incluso con los modelos más baratos. Las 3 herramientas se describen en lenguaje natural, pero la ejecución es rígida: el modelo no puede equivocar el comando ni malinterpretar el resultado. El resultado es un **éxito garantizado en cada consulta**: la skill y sus scripts deterministas guían al modelo a escudriñar la web hasta encontrar la respuesta.

1. **[SearXNG](https://github.com/searxng/searxng)** — metabuscador para la fase de búsqueda (multifuente, JSON)
2. **[Camofox](https://github.com/jo-inc/camofox-browser)** — navegador accesible vía API REST para sitios estándar
3. **[CloakBrowser](https://github.com/cloakhq/cloakbrowser)** — navegador sigiloso para sitios protegidos contra bots

El flujo típico: el agente primero busca con SearXNG, luego navega los resultados con Camofox (o CloakBrowser si el sitio está protegido).

## Beneficios

- **100% gratuito, autoalojado, sin límites.** Sin claves API que comprar, sin suscripciones, sin límites de tasa. Todo se ejecuta en tu máquina, Docker y npm. Uso ilimitado, costo cero.

- **Ligero, funciona en cualquier lugar.** Construido y probado en una Raspberry Pi — si funciona allí, funciona en todas partes. Consumo mínimo de recursos, sin necesidad de infraestructura pesada, funciona 24/7 en hardware de bajo consumo.

- **Búsqueda + navegación en un solo kit.** Sin necesidad de integración manual. La búsqueda y la navegación son dos fases distintas, ambas cubiertas.

- **Escalado automático de navegación.** Si Camofox es bloqueado por Cloudflare/Akamai, el agente cambia automáticamente a CloakBrowser.

- **Rendimiento inteligente.** SearXNG para la fase de búsqueda (milisegundos). Camofox y CloakBrowser solo se usan para navegar los sitios que realmente lo necesitan.

- **Selección automática del agente.** El agente de IA decide qué herramienta usar: SearXNG para la búsqueda inicial, Camofox para navegar, CloakBrowser si el sitio está protegido. Cero intervención humana.

- **Antialucinación por diseño.** El modo de investigación profunda de la skill impone un flujo "primero busca, luego responde": el agente debe verificar cada afirmación factual contra fuentes web en vivo, cotejar múltiples fuentes y nunca adivinar. No más respuestas inventadas.

- **Totalmente personalizable.** La SKILL.md es texto plano. Puedes editar las reglas principales, añadir las tuyas, eliminar lo que no necesites. Adáptala a tu flujo de trabajo, tu equipo, tus estándares.

- **Sigilo nativo.** CloakBrowser detecta automáticamente los desafíos de Cloudflare, Akamai, DataDome, Imperva, PerimeterX y DDoS-Guard, y espera a que se resuelvan antes de extraer contenido.

- **Funciona con cualquier agente.** La SKILL.md está escrita para OpenCode, pero la lógica es idéntica para cualquier agente de IA. El mismo README, el mismo package.json, todo funciona en todas partes. Solo dile a tu agente que convierta la skill para su entorno.

## Por qué es diferente

La mayoría de las herramientas web para agentes de IA se detienen donde empieza el muro: cuando un sitio lanza un desafío de Cloudflare o Akamai, devuelven un error y el agente se rinde. browser-search está diseñado para atravesarlo.

- **Búsqueda → navegación → bypass en una sola skill.** Sin integración manual, sin coste por consulta, sin API keys que comprar.
- **Escalada de tres niveles.** SearXNG para búsquedas en milisegundos, Camofox para el ~90% de sitios estándar, CloakBrowser cuando el sitio lo pone difícil — automáticamente, sin intervención humana.
- **Resultados anti-bot probados.** CloakBrowser aplica 58 parches a nivel de código fuente C++ y obtiene 0.9 en reCAPTCHA v3 (nivel humano, verificado en servidor), superando Cloudflare, Turnstile, DataDome, Akamai, Imperva, PerimeterX y DDoS-Guard — donde otras herramientas solo devuelven `blocked_by_challenge`.
- **Gratis, privado, autoalojado.** SearXNG, Camofox y CloakBrowser corren todos en tu máquina. Coste cero, ilimitado, nada medido.

Donde otras herramientas se rinden, browser-search sigue adelante.

## 🏆 Estado del arte

Estas tres herramientas fueron elegidas porque representan el estado del arte actual disponible hoy. Una skill como esta está diseñada para evolucionar: cuando surjan mejores herramientas, basta con actualizar la SKILL.md para reemplazarlas. 🔄

⭐ **Marca la estrella del repo y sigue** para mantenerte al día sobre nuevas herramientas, mejoras del flujo y actualizaciones de la orquestación. 🚀

## Arquitectura

```
┌─────────────────────────────────────────────────────────┐
│                    browser-search                        │
│                                                         │
│  ┌──────────────┐                                       │
│  │   Búsqueda   │                                       │
│  │               │                                       │
│  │  SearXNG      │  motores de búsqueda → URLs          │
│  │  (Docker)     │  resultados JSON, rápido             │
│  │  :8080        │                                       │
│  └──────────────┘                                       │
│         │                                                │
│         │ resultados listos → navegar                    │
│         ↓                                                │
│  ┌─────────────────────────────────────┐                │
│  │          Navegación                  │                │
│  │                                      │                │
│  │  ┌──────────────┐                   │                │
│  │  │   Camofox    │  navegador + REST │                │
│  │  │  (Docker)    │  JS, clic, eval   │                │
│  │  │  :9377       │                   │                │
│  │  └──────┬───────┘                   │                │
│  │         │                           │                │
│  │         │ si está bloqueado         │                │
│  │         ↓                           │                │
│  │  ┌──────────────┐                   │                │
│  │  │ CloakBrowser │  Chromium sigiloso│                │
│  │  │   (npm)      │  anti-bot, proxy  │                │
│  │  └──────────────┘                   │                │
│  └─────────────────────────────────────┘                │
└─────────────────────────────────────────────────────────┘
```

## Cómo funciona

### Fase 1 — Búsqueda con SearXNG

Contenedor Docker en `localhost:8080`. Metabuscador que consulta Google, Wikipedia, Bing, DuckDuckGo y muchos otros simultáneamente. Salida JSON con títulos, fragmentos y URLs.

**Ejemplo:**

```bash
node scripts/searxng/searxng.mjs search "largest llm benchmark 2026"
```

El agente ahora tiene una lista de URLs para visitar y decide autónomamente si navegarlas con Camofox o CloakBrowser según el sitio.

### Fase 2 — Navegación con Camofox

Contenedor Docker en `localhost:9377`. Expone un navegador Firefox completo a través de una API REST. El agente puede crear pestañas, navegar, hacer clic, desplazarse, ejecutar JavaScript arbitrario y estructurar datos.

**Incluye:** Readability.js de Mozilla para extraer artículos limpios, eliminando navegación, barra lateral y anuncios (~70% de ahorro de tokens).

**Comandos principales:**

```bash
# Single-URL extraction (Readability.js, auto-fallback to snapshot)
node scripts/camofox/camofox.mjs readability "https://example.com"

# JavaScript evaluation
node scripts/camofox/camofox.mjs evaluate "https://example.com" "document.title"

# Accessibility snapshot
node scripts/camofox/camofox.mjs snapshot "https://example.com"
```

### Fase 3 — Navegación con CloakBrowser (cuando Camofox no es suficiente)

Paquete npm basado en Playwright + `cloakbrowser`. Lanza un navegador Chromium con huella digital avanzada para eludir Cloudflare, Akamai, DataDome y otros sistemas anti-bot. Detección automática de desafíos con espera y reintento.

**Scripts disponibles:**

- `cloak-fetch.mjs` — fetch universal con detección de desafíos
- `cloak-script.mjs` — ejecución de scripts Playwright personalizados

**Ejemplo:**

```bash
node scripts/cloak/cloak-fetch.mjs "https://protected-site.com"
node scripts/cloak/cloak-fetch.mjs "https://protected-site.com" --proxy socks5://... --geoip

# Markdown output (requires: pip install markitdown)
node scripts/cloak/cloak-fetch.mjs "https://example.com" --format markdown
```

> **Nota de versión:** browser-search fija CloakBrowser `^0.6.3` y Playwright Core `1.64.1`. CloakBrowser 0.6 requiere Node.js 20.19+ o 22.12+. La skill usa el binario gratuito de CloakBrowser (Chromium 146; 145 en macOS), que no necesita clave de licencia; las actualizaciones del wrapper (soporte Linux arm64, descarga del binario más segura, fingerprint estable por perfil persistente, acciones humanizadas más fiables) también se aplican a él. No actualices CloakBrowser más allá de 0.6: desde 0.7 cada inicio necesita una clave de licencia (una clave gratuita, por correo electrónico, permite una sola sesión concurrente; más sesiones requieren un plan Pro de pago). Por eso la skill oculta el aviso "Update available" de CloakBrowser, y `scripts/check.sh` avisa si hay instalada una versión más reciente.

## Por qué tanto Camofox como CloakBrowser?

Porque la velocidad y el sigilo son un compromiso, y la herramienta adecuada depende del sitio.

**Camofox — rápido, estructurado, persistente.**
Camofox envuelve a Camoufox (un fork de Firefox a nivel C++) en una API REST con un navegador siempre caliente. Después de un arranque en frío de ~1-3s, cada solicitud es casi instantánea. Sus instantáneas de accesibilidad son ~90% más pequeñas que el HTML bruto, con referencias de elementos estables (e1, e2, ...) para una interacción fiable. Maneja ~90% de los sitios que no usan protección anti-bot avanzada: artículos, documentos, motores de búsqueda, páginas web estándar.

**CloakBrowser — sigiloso, anti-bot, bajo demanda.**
CloakBrowser lanza una nueva instancia de Chromium por solicitud (~1-3s de arranque cada vez). Utiliza huella digital avanzada, soporte de proxy, geoip y detección automática de desafíos para eludir Cloudflare, Akamai, DataDome, Imperva, PerimeterX y DDoS-Guard. Es el último recurso para el ~10% de los sitios que bloquean a Camofox.

**Números del mundo real:**

| Herramienta | Cloudflare estándar | Cloudflare Turnstile | DataDome |
|---|---|---|---|
| **Camoufox** (motor de Camofox) | hasta **~92%** [¹] | **~65-78%** [¹] | **60-75%** [¹] |
| **Playwright Stealth** | ~70-80% [¹] | ~40-55% [¹] | ~30-50% [¹] |

- **CloakBrowser** aplica **58 parches a nivel de código fuente C++** y obtiene **0.9 reCAPTCHA v3** (nivel humano, verificado por servidor), superando todas las pruebas anti-bot principales, incluyendo Cloudflare Turnstile y FingerprintJS [²]
- **Camofox** arranque en frío: **~1-3s** (una vez, luego ~0ms por solicitud vía API REST caliente) [³]
- **Playwright/Chromium** arranque en frío: **~0.5-6s** (cada lanzamiento, varía según el entorno) [⁴]

Camofox maneja la ruta rápida. CloakBrowser maneja los casos extremos. Juntos cubren toda la web sin huecos. El agente decide cuál usar.

### Fuentes

¹ "Camoufox Vs Playwright Stealth: Complete Comparison & Alternatives (2026)" — [blog.send.win](https://blog.send.win/camoufox-vs-playwright-stealth-complete-comparison-alternatives-2026/)
² CloakBrowser README — [github.com/cloakhq/cloakbrowser](https://github.com/cloakhq/cloakbrowser)
³ camoufox-pi README (cold start comparison) — [github.com/MonsieurBarti/camoufox-pi](https://github.com/MonsieurBarti/camoufox-pi)
⁴ Playwright issue #4345 (launch time variability) — [github.com/microsoft/playwright/issues/4345](https://github.com/microsoft/playwright/issues/4345)

## Instalación

### Paso 1 — Instalar la skill

Instala la definición de la skill en tu agente de IA con un solo comando:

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

Funciona con más de 70 agentes de IA, incluyendo OpenCode, Claude Code, Cursor, GitHub Copilot y más.

### Paso 2 — Configurar la infraestructura

```bash
git clone https://github.com/Johell1NS/browser-search
cd browser-search
npm install
node -e "import('cloakbrowser').then(c=>c.ensureBinary())"
```

CloakBrowser se instala con npm. SearXNG y Camofox requieren contenedores Docker separados — asegúrate de que estén ejecutándose antes de usar la skill.

Muestra este README a tu agente de IA para una instalación completa adaptada a tu entorno y plataforma.

browser-search no proporciona archivos docker-compose ni scripts de instalación específicos para cada plataforma. Tu agente de IA lee las referencias siguientes y adapta la configuración a tu sistema operativo, arquitectura y entorno automáticamente.

**Resumen de servicios:**

| Servicio | Cómo | Referencia |
|---|---|---|
| SearXNG | Docker, `:8080` | [docs.searxng.org](https://docs.searxng.org/admin/installation-docker.html) |
| Camofox | Docker, `:9377` | [github.com/jo-inc/camofox-browser](https://github.com/jo-inc/camofox-browser) |
| CloakBrowser | npm (requires `npm install` in skill dir + `ensureBinary`) | `scripts/cloak/cloak-fetch.mjs` |

**Configuración de SearXNG (obligatoria)**

La instalación por defecto de SearXNG tiene la salida JSON **desactivada**, y la skill la necesita: sin ella el script falla con `HTTP 403`. En el `settings.yml` de SearXNG (la carpeta `core-config` en la instalación Docker oficial) usa:

```yaml
use_default_settings: true
server:
  secret_key: "<random>"   # or set SEARXNG_SECRET
  limiter: false           # local instance: the limiter would block the script's JSON requests
search:
  formats: [html, json]
```

- `use_default_settings: true` mantiene motores y valores por defecto alineados con el proyecto original en cada actualización. Para activar motores adicionales, añade entradas como `engines:` → `- name: seznam` con `disabled: false`.
- Mantenlo local: enlaza SearXNG a `127.0.0.1` (`SEARXNG_HOST=127.0.0.1` en `.env`).
- La skill **no necesita** Valkey/Redis (SearXNG lo usa solo para el limiter, que queda desactivado).
- Si SearXNG no está en `http://127.0.0.1:8080`, define `SEARXNG_URL`.

**Para el agente de IA — lee estos archivos:**

| Archivo | Qué contiene |
|---|---|
| `SKILL.md` | Skill completa: comandos, escalado, solución de problemas |
| `scripts/cloak/cloak-fetch.mjs` | Uso de CloakBrowser CLI y todas las opciones |
| `scripts/setup.sh` | Dependencias del sistema |
| `scripts/check.sh` | Verificación post-instalación (sale con código 1 si un componente no funciona) |
| `docker/setup.md` | Consejos de configuración Docker |

**Nota:** `SKILL.md` está escrita para la sintaxis de **OpenCode** (`exec`, `node scripts`). Si tu agente usa un formato diferente (Claude Code, Cursor, etc.), léela y convierte los comandos a la sintaxis de tu agente antes de usar la skill.

## Variables de entorno

| Variable | Requerida para | Por defecto |
|---|---|---|
| `SEARXNG_URL` | SearXNG en otro host o puerto (URL base o `.../search`) | `http://127.0.0.1:8080` |
| `CAMOFOX_API_KEY` | evaluate, session, cleanup en Camofox | — |
| `CAMOFOX_ADMIN_KEY` | Endpoint stop de Camofox | — |
| `CAMOFOX_ACCESS_KEY` | Camofox iniciado con `CAMOFOX_ACCESS_KEY` (protege todas las rutas excepto `/health`) | — |
| `CAMOFOX_URL` | Camofox en otro host o puerto | `http://localhost:9377` |
| `CAMOFOX_CONTAINER` | Contenedor reiniciado en la recuperación (solo Camofox local) | `camofox-browser` |

## Qué NO hace esta skill

- **Redes sociales.** Instagram, Facebook, TikTok, LinkedIn y Twitter/X requieren inicio de sesión. `browser-search` no intenta navegarlas.
- **Descargar archivos.** Es de solo lectura (excepto capturas de pantalla explícitas).
- **Eludir muros de pago.** No evita sistemas de pago o inicio de sesión.

## Seguridad

browser-search incluye múltiples capas de protección de seguridad:

### Protecciones integradas

- **Prevención SSRF.** Las URLs se validan antes de la navegación — las IPs internas (`127.x`, `10.x`, `192.168.x`, `169.254.x`), los endpoints de metadatos en la nube y los TLD `.internal`/`.local` están bloqueados. La resolución DNS también se verifica para prevenir ataques de DNS rebinding.
- **Sandbox de scripts.** Los scripts personalizados (`cloak-script.mjs`) se ejecutan en una sandbox que restringe la superficie de la API de Playwright (solo los métodos autorizados en `page`, `browser`, `context` son accesibles). Nota: las API de Node.js siguen disponibles — para un aislamiento completo se necesitaría un `vm.Context`. Usa `--unsafe` para omitir la sandbox y la protección SSRF.
- **Protección contra path traversal.** Las rutas de `--script` deben estar dentro del directorio de la skill. Las rutas absolutas y la traversación con `../` están bloqueadas.
- **Rate limiting.** 30 solicitudes/minuto por defecto para prevenir DoS accidentales o activación anti-bot (usa `--no-rate-limit` para deshabilitar).
- **Nombres de archivo seguros.** Las capturas de pantalla usan UUID aleatorios en lugar de marcas de tiempo predecibles.
- **Supresión de stack traces.** La salida de errores omite los stack traces por defecto. Usa `--verbose` para depuración.

### Buenas prácticas

- **Claves API.** Usa variables de entorno (`$CAMOFOX_API_KEY`) o `--env-file` para Docker. Nunca pegues claves en la línea de comandos — aparecen en `ps aux` y el historial del shell.
- **Enlace Docker.** Usa siempre el prefijo `127.0.0.1:` para el mapeo de puertos (`-p 127.0.0.1:9377:9377`). Nunca expongas en `0.0.0.0`.
- **Codificación URL.** Los scripts deterministas manejan la codificación internamente. No se necesita escapado manual.
- **Versiones fijas.** Las dependencias usan versiones exactas (sin rangos `^`) y `package-lock.json` para builds reproducibles.

### Auditoría

Ejecuta `bash scripts/audit.sh` para verificar la postura de seguridad de tu instalación.

### Riesgos residuales

- **Inyección de prompt.** Un agente de IA puede ser engañado para realizar acciones dañinas. Las herramientas mitigan el daño pero no pueden prevenir un agente completamente comprometido.
- **Supply chain.** CloakBrowser descarga un binario de Chromium desde `cloakbrowser.dev`. El binario está verificado por SHA-256 pero es propietario.
- **Automatización del navegador.** Cualquier herramienta con acceso al navegador tiene riesgos inherentes. Ejecuta en entornos aislados cuando sea posible.

## Participa

browser-search es open source y gratuito. Si te resulta útil:

- ⭐ **Marca la estrella del repo** — ayuda a otros a descubrirlo
- 🐛 **Abre un issue** — reporta errores o sugiere funciones
- 🔀 **Envía un PR** — corrige, mejora, extiende
- 💬 **Compártelo** — con tu equipo, en Reddit, Twitter, Discord
- 🧠 **Adáptalo** — haz un fork, ajusta la SKILL.md, hazlo tuyo

Cada contribución, por pequeña que sea, lo hace mejor.

## FAQ

Consulta [FAQ.md](../FAQ.md) para preguntas frecuentes sobre instalación, arquitectura, decisiones de diseño y problemas comunes.

## Licencia

MIT
