# Docker Container Setup

Initial setup and diagnostics for SearXNG and Camofox containers.
Containers are configured to start automatically on boot (`--restart unless-stopped`).

## Initial Setup

```bash
# SearXNG (via docker-compose)
# Follow: https://docs.searxng.org/admin/installation-docker.html
# In searxng/.env set SEARXNG_HOST=127.0.0.1 so :8080 is not exposed on 0.0.0.0
# In settings.yml enable the JSON output (required, see "SearXNG configuration" below)
cd <searxng-directory> && docker compose up -d

# Camofox (official GHCR image)
# ⚠️  SECURITY: Use --env-file for API keys (never pass on command line)
# Create a .env file with two random keys: CAMOFOX_API_KEY=... and CAMOFOX_ADMIN_KEY=...
# The scripts need the same keys: see "API keys" below
docker start camofox-browser 2>/dev/null || docker run -d \
  --name camofox-browser \
  --restart unless-stopped \
  --tmpfs /tmp \
  --tmpfs /home/camofox/.cache \
  --memory 2g \
  --cpus 2 \
  --pids-limit 1024 \
  --security-opt no-new-privileges \
  --ulimit core=0 \
  --shm-size=2g \
  --log-opt max-size=10m --log-opt max-file=3 \
  -v camofox-data:/root/.camofox \
  -e CAMOFOX_CRASH_REPORT_ENABLED=false \
  -e MAX_OLD_SPACE_SIZE=512 \
  -p 127.0.0.1:9377:9377 \
  --env-file .env \
  ghcr.io/jo-inc/camofox-browser:1.19.0
```

> **Windows / Git Bash:** prefix the command with `MSYS_NO_PATHCONV=1` (`MSYS_NO_PATHCONV=1 docker run -d ...`), otherwise `/tmp` and the other container paths are rewritten as Windows paths (e.g. `C:/Program Files/Git/tmp`) and Docker rejects them with `invalid mount path`. Not needed on Linux/macOS or in PowerShell.

> **API keys:** the `.env` file gives the keys only to the container. The scripts read `CAMOFOX_API_KEY` and `CAMOFOX_ADMIN_KEY` from their own environment: set both there too, with the same values, as permanent user environment variables (on Windows the user variables of the system, on Linux/macOS the shell profile or the settings of your agent), then restart the terminal and the agent. Without them pages are still read, but the periodic cleanup of the saved cookies is refused (`403`), so Camofox gets slower and slower, and `/stop` is refused too. `bash <skill_dir>/scripts/check.sh` tells when the API key is missing or different.

> Some kernels (e.g. Raspberry Pi OS with `cgroup_disable=memory`) have no memory cgroup: Docker then ignores `--memory` and warns "No memory limit support". That is harmless: the Camofox server also has an internal RSS threshold (1500 MB) that restarts the browser.

## SearXNG configuration

SearXNG reads `settings.yml` from the folder mounted on `/etc/searxng` (`core-config` in the official Docker setup). Restart the container after every change.

**No folder on the host?** If the container was started without mounting one, `settings.yml` is in a Docker volume (`docker inspect <container>` shows `"Type": "volume"` for `/etc/searxng`). Edit a copy and write it back; the same commands work on Linux, macOS and Windows (Git Bash, not PowerShell):

```bash
docker exec <container> sh -c 'cp /etc/searxng/settings.yml /etc/searxng/settings.yml.bak'
docker exec <container> sh -c 'cat /etc/searxng/settings.yml' > settings.yml
# edit settings.yml, then:
docker exec -i <container> sh -c 'cat > /etc/searxng/settings.yml' < settings.yml
docker restart <container>
```

Keep that copy, it contains your `secret_key`: a restart keeps the volume, but a container created again starts with a new, default one. To avoid it, put the file in a folder of yours and create the container with that folder mounted on `/etc/searxng` (stop and rename the old container first, so you can go back to it):

```bash
# <folder>: full path of the folder with settings.yml (on Windows: C:/Users/<you>/searxng/core-config)
docker run -d --name searxng --restart unless-stopped \
  -p 127.0.0.1:8080:8080 \
  -v "<folder>:/etc/searxng" \
  searxng/searxng:latest
```

> **Linux:** the container takes ownership of the folder (user `977`), so later changes to `settings.yml` need `sudo`.

> **Windows / Git Bash:** prefix `docker run` with `MSYS_NO_PATHCONV=1` and write the folder as `C:/...`, with forward slashes. With `docker exec`, keep the container paths inside `sh -c '...'` as in the commands above: in `docker exec <container> cat /etc/searxng/settings.yml` Git Bash rewrites the path as a Windows one and the command fails.

**Required.** By default the JSON output is off and `searxng.mjs` fails with `HTTP 403`:

```yaml
use_default_settings: true
server:
  secret_key: "<random>"   # e.g. openssl rand -hex 32; never reuse someone else's
  limiter: false           # local instance: the limiter would block the script's JSON requests
search:
  formats: [html, json]
```

**Optional: shorter suspensions.** With the defaults, an engine that answers with a Cloudflare CAPTCHA stays off for 15 days and one with a reCAPTCHA for 7 days. For a personal instance a few hours are enough. Add under `search:`:

```yaml
  suspended_times:
    cf_SearxEngineCaptcha: 7200
    cf_SearxEngineAccessDenied: 3600
    recaptcha_SearxEngineCaptcha: 3600
```

**Optional: Wikipedia, Wikidata and OpenStreetMap.** Recent SearXNG versions do not load these engines without a contact (the log says `requires general.contact_url`), because Wikimedia asks automated clients to identify themselves. Add a web page or an email address **of yours**: it is sent with the requests to these sites and to a few other engines, so choose one you do not mind sharing, and never copy someone else's. Without it only these engines are missing, the others work:

```yaml
general:
  contact_url: "<your page or email address>"
```

**Brave news, images and videos: `too many requests`.** With the SearXNG image `2026.12.23` Brave refuses the requests sent over HTTP/3 and accepts the same ones over HTTP/2. Turn HTTP/3 off on `brave`: the setting also applies to `brave.news`, `brave.images` and `brave.videos`. If `settings.yml` already has an `engines:` list, add the line there, or add `enable_http3: false` to the `brave` entry if there is one:

```yaml
engines:
  - {name: brave, enable_http3: false}
```

**Optional: more engines.** Many engines are off by default. This is a tested selection to choose from; more engines spread the load, so a single suspended one matters less. If SearXNG drops an engine in a later version, remove its line. `bing` is not in the list on purpose: its web search answers automated requests with results that do not match the query ([searxng#4964](https://github.com/searxng/searxng/issues/4964)), so `searxng.mjs` leaves it out even when it is on:

```yaml
engines:
  - {name: anaconda, disabled: false}
  - {name: ansa, disabled: false}
  - {name: bitbucket, disabled: false}
  - {name: bitchute, disabled: false}
  - {name: caddy.community, disabled: false}
  - {name: codeberg, disabled: false}
  - {name: crates.io, disabled: false}
  - {name: crossref, disabled: false}
  - {name: discuss.python, disabled: false}
  - {name: duden, disabled: false}
  - {name: emojipedia, disabled: false}
  - {name: gitea.com, disabled: false}
  - {name: gitlab, disabled: false}
  - {name: goodreads, disabled: false}
  - {name: hackernews, disabled: false}
  - {name: hex, disabled: false}
  - {name: huggingface, disabled: false}
  - {name: jisho, disabled: false}
  - {name: lib.rs, disabled: false}
  - {name: lobste.rs, disabled: false}
  - {name: metacpan, disabled: false}
  - {name: mozhi, disabled: false}
  - {name: npm, disabled: false}
  - {name: ollama, disabled: false}
  - {name: openalex, disabled: false}
  - {name: openlibrary, disabled: false}
  - {name: openmeteo, disabled: false}
  - {name: openrepos, disabled: false}
  - {name: packagist, disabled: false}
  - {name: pi-hole.community, disabled: false}
  - {name: pkg.go.dev, disabled: false}
  - {name: pub.dev, disabled: false}
  - {name: quark, disabled: false}
  - {name: qwant, disabled: false}
  - {name: rubygems, disabled: false}
  - {name: seznam, disabled: false}
  - {name: sogou, disabled: false}
  - {name: sourcehut, disabled: false}
  - {name: tmdb, disabled: false}
  - {name: uxwing, disabled: false}
  - {name: voidlinux, disabled: false}
  - {name: wiby, disabled: false}
  - {name: wikibooks, disabled: false}
  - {name: wikiquote, disabled: false}
  - {name: wikisource, disabled: false}
  - {name: wikispecies, disabled: false}
  - {name: wikiversity, disabled: false}
  - {name: wikivoyage, disabled: false}
  - {name: wolframalpha, disabled: false}
  - {name: yacy, disabled: false}
  - {name: yahoo, disabled: false}
  - {name: yandex, disabled: false}
```

**Optional: container limits.** SearXNG runs well with 1 GB of memory, 200 processes, `/tmp` as tmpfs and `no-new-privileges` (in a compose file: `mem_limit`, `pids_limit`, `tmpfs`, `security_opt`).

## Security Notes

- **Port binding:** Always use `127.0.0.1:` prefix to bind to localhost only. Never expose to `0.0.0.0`.
- **API keys:** Use `--env-file .env` instead of `-e` on command line. Keys in command line appear in `ps aux` and shell history.
- **Resource limits:** `--memory`, `--cpus`, and `--pids-limit` prevent container runaway.
- **Process limit:** keep `--pids-limit` at 1024. It counts threads too, and Firefox uses many: 130-190 at rest and over 200 on heavy pages, more on CPUs with many cores. With the 200 suggested in earlier versions of this guide the kernel refuses new threads ("fork rejected by pids controller"): tabs crash (`Target crashed`) or hang until the browser is restarted, while `/health` still says ok. To fix an existing container without recreating it: `docker update --pids-limit 1024 camofox-browser` (`bash <skill_dir>/scripts/check.sh` warns when the limit is below 512).
- **Writable dirs:** `--tmpfs /tmp` and `--tmpfs /home/camofox/.cache` provide writable temp/cache for browser profiles. `--read-only` is intentionally omitted as Camofox needs writable profile storage.
- **No new privileges:** `--security-opt no-new-privileges` prevents privilege escalation.
- **Core dumps disabled:** `--ulimit core=0` is essential. Firefox (Camoufox) crashes now and then and restarts by itself; without this flag every crash writes a 10 MB–1.2 GB `core.*` file in `/app` (Docker's `core_pattern=core` and `LimitCORE=infinity`), and over a few months they can fill tens of GB. With `core=0` the browser restarts as before but writes nothing.
- **Shared memory:** `--shm-size=2g` raises `/dev/shm` from Docker's 64 MB default (2g is the value in the official jo-inc/camofox-browser Makefile); with 64 MB the Firefox renderer crashes ("page crashed") on heavy pages such as IMDb. An existing container keeps its old value until it is recreated (`bash <skill_dir>/scripts/check.sh` warns when it is below 1 GB).
- **Node heap:** `-e MAX_OLD_SPACE_SIZE=512` raises the server heap limit (image default: 128 MB). With 128 MB the server can hit `FATAL ERROR: Reached heap limit` when it recreates the session and reloads a large `storage-state.json` (several MB). On low-RAM machines 256 is enough.
- **Persisted storage:** the `camofox-data` volume holds cookies and localStorage of every visited site and grows without limit. The scripts reset it by themselves every 7 days (see `data/advanced-browsing-reference.md`, "Storage" note); no manual action needed, as long as `CAMOFOX_API_KEY` is set in their environment (see "API keys" above).
- **Log rotation:** `--log-opt max-size=10m --log-opt max-file=3` caps the container logs at 30 MB.
- **`camofox-data` volume:** keeps cookies/profiles (`/root/.camofox`) when the container is recreated (e.g. for an image upgrade). The 1.19.0 release notes announce a non-root layout (`/home/camofox/.camofox`), but the published `1.19.0` image still runs as root and keeps its data in `/root/.camofox`. Before upgrading, check with `docker run --rm --entrypoint sh <image> -c 'id; echo $HOME'`: if the image runs as a non-root user, mount the volume at `<HOME>/.camofox` instead.
- **Telemetry off:** `CAMOFOX_CRASH_REPORT_ENABLED=false` stops anonymized crash reports from being sent to an external server.
- **Pinned version:** use the explicit tag (`1.19.0`), not `latest`, so upgrades are always a choice. Check the skill after every upgrade (see below).

## Upgrading / recreating the container

```bash
docker pull ghcr.io/jo-inc/camofox-browser:<new-version>
docker tag ghcr.io/jo-inc/camofox-browser:<current-version> camofox-browser:<current-version>-backup   # for rollback
docker stop camofox-browser && docker rm camofox-browser
# then run the docker run above again with the new tag (the camofox-data volume keeps the cookies)
```

Before `docker rm`, make sure you still have the `.env` file used by `--env-file` (it holds `CAMOFOX_API_KEY` / `CAMOFOX_ADMIN_KEY`): once the container is removed it is the only copy of the keys. On Windows / Git Bash, run the new `docker run` with `MSYS_NO_PATHCONV=1` (see the note under the command above), otherwise Camofox stays down until the command is fixed.

After the upgrade run `bash <skill_dir>/scripts/check.sh` and a test `smart-extract.mjs`. Crash diagnostics: `docker exec camofox-browser sh -c 'ls /app/core.* 2>/dev/null | wc -l'` must return `0`.

If the container has another name or Camofox listens elsewhere, set `CAMOFOX_CONTAINER` and `CAMOFOX_URL` (see `data/advanced-browsing-reference.md`).

## Diagnostics

```bash
# Check running containers
docker ps | grep -E 'searxng|camofox'

# Individual health checks
curl -s http://localhost:9377/health   # Camofox
curl -s http://localhost:8080/health   # SearXNG
```

### "ports are not available" / "address already in use" when starting Camofox

The host port (9377) is taken, so Docker cannot start the container. `camofox.mjs` reports it with a hint for the current system.

- **Linux / macOS:** another process holds the port: find it with `ss -ltnp | grep 9377` (Linux) or `lsof -i :9377` (macOS), and stop it.
- **Windows (Docker Desktop):** besides another process, Windows can reserve the port for Hyper-V/WinNAT, often after a reboot or an update. Check with `netsh interface ipv4 show excludedportrange protocol=tcp`: if 9377 falls in a listed range, run `net stop winnat` then `net start winnat` in an administrator terminal and start the container again.

If the port cannot be freed, recreate the container on another host port (e.g. `-p 127.0.0.1:9378:9377`) and set `CAMOFOX_URL=http://localhost:9378`.

### SearXNG engines suspended

SearXNG suspends an engine after a CAPTCHA or a "too many requests" answer, for a time set by `search.suspended_times` in `settings.yml` (by default 3 minutes for too many requests, one hour for a CAPTCHA, 7 to 15 days for a reCAPTCHA or Cloudflare one). While engines are suspended, more queries only return fewer results: `searxng.mjs` says so in `warning` and suggests engines that are still answering. Shorter times and more engines help: see "SearXNG configuration" above.
