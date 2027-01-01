<p align="center">
  <img src="../img/logoMedium-browser-search.png" alt="browser-search logo" width="340">
</p>

<h1 align="center">browser-search</h1>

<p align="center">
  <b>Permite que tu agente de IA busque en la web y lea las páginas que encuentra, incluidas muchas que bloquean a los bots.</b><br>
  Gratis, en tu propio equipo, sin claves de API.
</p>

<p align="center">
  <a href="https://github.com/Johell1NS/browser-search/releases"><img src="https://img.shields.io/github/v/release/Johell1NS/browser-search" alt="Release"></a>
  <a href="https://github.com/Johell1NS/browser-search/stargazers"><img src="https://img.shields.io/github/stars/Johell1NS/browser-search" alt="GitHub stars"></a>
  <a href="../LICENSE"><img src="https://img.shields.io/github/license/Johell1NS/browser-search" alt="License: MIT"></a>
  <a href="https://nodejs.org"><img src="https://img.shields.io/badge/node-%3E%3D20.19-brightgreen" alt="Node.js >=20.19"></a>
</p>

<p align="center">
  Funciona con OpenCode, Claude Code, Cursor, GitHub Copilot, OpenClaw y otros agentes compatibles con skills.
</p>

<p align="center"><a href="../README.md">English</a> · <a href="README.zh-CN.md">简体中文</a> · <b>Español</b> · <a href="README.ja.md">日本語</a> · <a href="README.ko.md">한국어</a> · <a href="README.pt-BR.md">Português (Brasil)</a> · <a href="README.fr.md">Français</a> · <a href="README.de.md">Deutsch</a> · <a href="README.ru.md">Русский</a> · <a href="README.ar.md">العربية</a> · <a href="README.hi.md">हिन्दी</a> · <a href="README.it.md">Italiano</a></p>

## Míralo en acción

<p align="center">
  <img src="../img/demo.gif" alt="Demo: el agente encuentra la nota de The Odyssey en IMDb y el precio de una RTX 4090 usada, también en páginas que bloquean una descarga simple" width="760">
</p>

<details>
<summary><b>Qué devuelve el script cuando una página está bloqueada</b></summary>

<br>

Britannica rechazó la petición simple, así que el script abrió la página con un navegador en la misma llamada:

```bash
node scripts/smart-extract.mjs "https://www.britannica.com/story/why-is-the-sky-blue"
```

```jsonc
// salida real, abreviada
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

Nunca escribes estos comandos: haces una pregunta y el agente los ejecuta.

</details>

⭐ **¿Te resulta útil? Una estrella ayuda a que otras personas lo encuentren.**

## Primeros pasos

Necesitas **Docker**, **Node.js** (22.20 o superior para `npx skills`, o 20.19 o superior [clonando el repositorio](#install-without-npx-skills)) y unos 5 GB de espacio en disco.

**1. Añade la skill a tu agente:**

```bash
npx skills add Johell1NS/browser-search
```

**2. Pega esto en tu agente**, que adapta la instalación a tu sistema:

```text
Configura la skill browser-search en este ordenador. Ya está instalada como skill: busca su carpeta y trabaja desde ahí.

1. Lee SKILL.md y docker/setup.md.
2. En la carpeta de la skill ejecuta `npm install` y después `node -e "import('cloakbrowser').then(c => c.ensureBinary())"`.
3. Inicia SearXNG y Camofox con Docker como se describe en docker/setup.md, adaptando los comandos a mi sistema. Si ya están en marcha, úsalos. Publica sus puertos solo en 127.0.0.1 y activa la salida JSON en el settings.yml de SearXNG.
4. Genera valores aleatorios para CAMOFOX_API_KEY y CAMOFOX_ADMIN_KEY. Pásalos al contenedor con un archivo .env y define los mismos valores como variables de entorno permanentes para los scripts. No los muestres.
5. Ejecuta `bash scripts/check.sh` y corrige lo que indique, hasta que pasen todas las comprobaciones.
6. Pruébala: haz una búsqueda con scripts/searxng/searxng.mjs, lee uno de los resultados con scripts/smart-extract.mjs y dime cómo ha ido.

Pregúntame antes de modificar o eliminar un contenedor que ya exista.
```

**3. Pregunta algo:**

> Busca en la web las limitaciones actuales de la replicación lógica de PostgreSQL y cita tus fuentes.

No hay un `docker-compose.yml` listo para usar, y es a propósito: tu agente lee la guía y prepara la instalación adecuada para tu sistema operativo y tu hardware.

## Qué obtiene tu agente

- **Un solo comando para leer cualquier página.** Primero se hace una petición simple, y su respuesta se conserva solo cuando es seguro que está completa. Las demás páginas se abren con Camofox, y las que no puede leer se reintentan con CloakBrowser, sin dejar ninguna decisión al agente.
- **Más que páginas web.** PDF, feeds RSS y Atom, sitemaps, archivos JSON y CSV. Las 194 páginas de la [especificación HTTP](https://www.rfc-editor.org/rfc/rfc9110.pdf) llegan con una sola llamada. También puede buscar imágenes y guardarlas para que el agente las vea.
- **Muchos buscadores a la vez.** SearXNG los consulta juntos y marca los resultados encontrados por varios buscadores. Si alguno falla, la salida lo indica.
- **Texto limpio.** Los menús, los anuncios y los avisos de cookies se eliminan cuando es posible, así el agente gasta menos tokens en ellos.
- **Solo las líneas que necesita.** El agente puede buscar unas palabras en una página o en un PDF largo y recibir únicamente las líneas que las contienen.
- **Fallos visibles.** Una página que sigue bloqueada vuelve como `ok: false` con el motivo, así el agente no la confunde con el contenido.
- **Reparación automática.** Si Camofox o SearXNG dejan de responder en tu equipo, los scripts los reinician y continúan.
- **Respuestas basadas en fuentes.** La skill indica al agente que busque primero, compare varias fuentes y las cite. Esto reduce las respuestas inventadas, pero ninguna herramienta puede descartarlas.

## Cómo funciona

```text
pregunta → SearXNG (busca) → petición simple (sin navegador)
  → Camofox (si hace falta un navegador) → CloakBrowser (solo si hay bloqueo)
  → respuesta con fuentes
```

| Herramienta | Función | Se ejecuta como |
|---|---|---|
| [SearXNG](https://github.com/searxng/searxng) | Encuentra páginas consultando muchos buscadores | Docker, puerto 8080 |
| Petición simple | Lee los archivos de texto y las páginas cuyo HTML ya está completo, sin navegador | Node.js, con el paquete npm [linkedom](https://github.com/WebReflection/linkedom) |
| [Camofox](https://github.com/jo-inc/camofox-browser) | Lee las páginas que necesitan un navegador, con uno basado en Firefox que está siempre activo | Docker, puerto 9377 |
| [CloakBrowser](https://github.com/CloakHQ/CloakBrowser) | Reintenta las páginas bloqueadas con un Chromium stealth, que se inicia solo cuando hace falta | Paquete npm |

¿Por qué dos navegadores? Camofox permanece abierto y se ocupa de la mayoría de los sitios. CloakBrowser arranca desde cero cada vez, pero supera algunas protecciones que detienen a Camofox.

Las reglas que sigue el agente están en [SKILL.md](../SKILL.md): texto plano que puedes editar.

## Comparación

| | browser-search | API externas de búsqueda y scraping | Lectura simple de páginas |
|---|---|---|---|
| Coste | Gratis, en tu hardware | Normalmente pago por uso | Gratis |
| Clave de API | No | Normalmente | No |
| Páginas creadas con JavaScript | Sí | Normalmente | No |
| Páginas bloqueadas | Se reintentan con un navegador stealth | Depende del servicio | Devuelve el error |
| Quién ve tus búsquedas | Los buscadores y los sitios | También el proveedor | El sitio |
| Instalación | Docker, Node.js, unos 5 GB | Ninguna | Ninguna |

Una API externa es mejor opción si haces scraping a gran escala o no puedes usar Docker.

## Límites

- **Algunos sitios siguen diciendo que no.** Las protecciones más estrictas pueden detener a ambos navegadores. El resultado depende del sitio y de tu dirección IP.
- **Los buscadores pueden frenarte.** No hay una cuota, pero pueden suspender una dirección que envía demasiadas consultas. El script las espacia.
- **Sin redes sociales.** Instagram, Facebook, TikTok, LinkedIn, X y Reddit exigen iniciar sesión o bloquean a los bots. El agente usa solo lo que muestran los resultados de búsqueda.
- **Sin muros de pago ni inicios de sesión.** La skill no los elude.
- **Casi sin descargas.** Lee páginas y archivos de texto. Los únicos archivos que guarda para ti son las imágenes, las capturas de pantalla y los PDF que pidas.

## Seguridad

- **Mantenlo en local.** Publica los puertos de Docker solo en `127.0.0.1` y guarda las claves en variables de entorno o en un archivo `.env`, nunca en la línea de comandos.
- **Tu red sigue siendo privada.** Las peticiones simples y ambos navegadores rechazan las direcciones de tu ordenador y de tu red local, incluso cuando un sitio web redirige a ellas. No se comprueban los enlaces pulsados en una pestaña abierta ni los scripts propios. Para leer tus páginas locales, define `BROWSER_SEARCH_ALLOW_LOCAL=1`.
- **Scripts propios.** `cloak-script.mjs` limita las funciones del navegador que puede usar un script, pero no Node.js. Ejecuta solo scripts en los que confíes.
- **Inyección de prompts.** Una página web puede contener texto escrito para engañar a un agente. Ten cuidado con los agentes que también pueden actuar sobre tus archivos o cuentas.
- **El Chromium de CloakBrowser es propietario.** Es de uso gratuito y su suma de verificación se comprueba al descargarlo, pero su código fuente no es público.

`bash scripts/audit.sh` comprueba tu instalación.

## Referencia

<details>
<summary id="install-without-npx-skills"><b>Instalar sin <code>npx skills</code></b></summary>

<br>

```bash
git clone https://github.com/Johell1NS/browser-search
cd browser-search
npm install
node -e "import('cloakbrowser').then(c => c.ensureBinary())"
```

Después indica a tu agente el archivo `SKILL.md` y dale el prompt de [Primeros pasos](#primeros-pasos).

</details>

<details>
<summary><b>Error <code>Cannot find package 'cloakbrowser'</code></b></summary>

<br>

`npx skills add` copia los archivos de la skill, pero no instala sus paquetes. En la carpeta de la skill ejecuta:

```bash
npm install
node -e "import('cloakbrowser').then(c => c.ensureBinary())"
bash scripts/check.sh
```

</details>

<details>
<summary><b>Configuración de SearXNG (obligatoria)</b></summary>

<br>

La salida JSON de SearXNG está desactivada por defecto y, sin ella, el script falla con `HTTP 403`. En `settings.yml`:

```yaml
use_default_settings: true
server:
  secret_key: "<random>"   # o define SEARXNG_SECRET
  limiter: false           # instancia local: el limiter bloquearía las peticiones JSON del script
search:
  formats: [html, json]
```

No hace falta Valkey/Redis. Más buscadores, tiempos de suspensión y opciones del contenedor en [docker/setup.md](../docker/setup.md).

</details>

<details>
<summary><b>Variables de entorno</b></summary>

<br>

| Variable | Para qué sirve | Valor por defecto |
|---|---|---|
| `SEARXNG_URL` | SearXNG en otro host o puerto (URL base o `.../search`) | `http://127.0.0.1:8080` |
| `CAMOFOX_URL` | Camofox en otro host o puerto | `http://localhost:9377` |
| `CAMOFOX_API_KEY` | Ejecución de JavaScript, sesiones y limpieza en Camofox | ninguno |
| `CAMOFOX_ADMIN_KEY` | Reinicio del navegador dentro de Camofox | ninguno |
| `CAMOFOX_ACCESS_KEY` | Camofox iniciado con una clave de acceso, que protege todas las rutas excepto `/health` | ninguno |
| `CAMOFOX_CONTAINER` | Contenedor que se reinicia durante una reparación (solo Camofox local) | `camofox-browser` |
| `BROWSER_SEARCH_ALLOW_LOCAL` | `1` permite que el agente abra las páginas de tu ordenador y de tu red local | ninguno |

</details>

<details>
<summary><b>Por qué CloakBrowser se queda en la versión 0.6</b></summary>

<br>

A partir de la 0.7, cada inicio requiere una clave de licencia, y la clave gratuita permite una sola sesión a la vez. La versión 0.6 con su navegador gratuito (Chromium 146, 145 en macOS) no necesita clave. Es una versión más antigua, así que las protecciones más recientes pueden reconocerla con más facilidad. La skill oculta el aviso "Update available" y `scripts/check.sh` te avisa si hay instalada una versión más nueva.

</details>

<details>
<summary><b>¿Por qué una skill y no un servidor MCP?</b></summary>

<br>

Un servidor MCP suele poner en el contexto del agente la descripción de todas sus herramientas desde el principio. Una skill añade solo su nombre y una breve descripción: las instrucciones completas se cargan cuando el agente las necesita. Además, es texto plano que puedes leer y editar, sin otro servidor que mantener en marcha.

</details>

<details>
<summary><b>Archivos para tu agente</b></summary>

<br>

| Archivo | Contenido |
|---|---|
| [SKILL.md](../SKILL.md) | Reglas, comandos y opciones |
| [docker/setup.md](../docker/setup.md) | Instalación con Docker, diagnóstico y actualizaciones |
| [data/advanced-browsing-reference.md](../data/advanced-browsing-reference.md) | Capturas de pantalla, clics, sesiones, proxies |
| [scripts/check.sh](../scripts/check.sh) | Comprobación general, termina con el código 1 si algo no funciona |

Los comandos de `SKILL.md` empiezan por `exec`, como en OpenCode. Los demás agentes ejecutan la parte `node ...` en su propia shell.

</details>

## Participa

[Abre una issue](https://github.com/Johell1NS/browser-search/issues) por un error o un sitio que no funciona, pregunta en [Discussions](https://github.com/Johell1NS/browser-search/discussions) o envía una pull request. Novedades en [X](https://x.com/Johell1NS).

## Licencia

[MIT](../LICENSE). SearXNG, Camofox y CloakBrowser tienen sus propias licencias.
