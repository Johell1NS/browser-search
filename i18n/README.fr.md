<p align="center">
  <img src="../img/logoMedium-browser-search.png" alt="browser-search logo" width="340">
</p>

<h1 align="center">browser-search</h1>

<p align="center">
  <b>Permettez à votre agent IA de chercher sur le web et de lire les pages qu'il trouve, y compris beaucoup de celles qui bloquent les bots.</b><br>
  Gratuit, sur votre propre machine, sans clé API.
</p>

<p align="center">
  <a href="https://github.com/Johell1NS/browser-search/releases"><img src="https://img.shields.io/github/v/release/Johell1NS/browser-search" alt="Release"></a>
  <a href="https://github.com/Johell1NS/browser-search/stargazers"><img src="https://img.shields.io/github/stars/Johell1NS/browser-search" alt="GitHub stars"></a>
  <a href="../LICENSE"><img src="https://img.shields.io/github/license/Johell1NS/browser-search" alt="License: MIT"></a>
  <a href="https://nodejs.org"><img src="https://img.shields.io/badge/node-%3E%3D20.19-brightgreen" alt="Node.js >=20.19"></a>
</p>

<p align="center">
  Fonctionne avec OpenCode, Claude Code, Cursor, GitHub Copilot, OpenClaw et d'autres agents compatibles avec les skills.
</p>

<p align="center"><a href="../README.md">English</a> · <a href="README.zh-CN.md">简体中文</a> · <a href="README.es.md">Español</a> · <a href="README.ja.md">日本語</a> · <a href="README.ko.md">한국어</a> · <a href="README.pt-BR.md">Português (Brasil)</a> · <b>Français</b> · <a href="README.de.md">Deutsch</a> · <a href="README.ru.md">Русский</a> · <a href="README.ar.md">العربية</a> · <a href="README.hi.md">हिन्दी</a> · <a href="README.it.md">Italiano</a></p>

## Voyez-la à l'œuvre

<p align="center">
  <img src="../img/demo.gif" alt="Démo : l'agent trouve la note IMDb de The Odyssey et le prix d'une RTX 4090 d'occasion, y compris sur des pages qui bloquent une simple requête" width="760">
</p>

<details>
<summary><b>Ce que renvoie le script quand une page est bloquée</b></summary>

<br>

Britannica a refusé la requête simple, le script a donc ouvert la page avec un navigateur dans le même appel :

```bash
node scripts/smart-extract.mjs "https://www.britannica.com/story/why-is-the-sky-blue"
```

```jsonc
// sortie réelle, abrégée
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

Vous ne tapez jamais ces commandes : vous posez une question et l'agent les exécute.

</details>

⭐ **Elle vous est utile ? Une étoile aide d'autres personnes à la trouver.**

## Démarrage rapide

Il vous faut **Docker**, **Node.js** (22.20 ou plus pour `npx skills`, ou 20.19 ou plus [en clonant le dépôt](#install-without-npx-skills)) et environ 5 Go d'espace disque.

**1. Ajoutez la skill à votre agent :**

```bash
npx skills add Johell1NS/browser-search
```

**2. Collez ceci dans votre agent**, qui adapte l'installation à votre système :

```text
Configure la skill browser-search sur cet ordinateur. Elle est déjà installée en tant que skill : trouve son dossier et travaille à partir de là.

1. Lis SKILL.md et docker/setup.md.
2. Dans le dossier de la skill, exécute `npm install`, puis `node -e "import('cloakbrowser').then(c => c.ensureBinary())"`.
3. Démarre SearXNG et Camofox avec Docker comme décrit dans docker/setup.md, en adaptant les commandes à mon système. S'ils tournent déjà, utilise-les. Publie leurs ports uniquement sur 127.0.0.1 et active la sortie JSON dans le settings.yml de SearXNG.
4. Génère des valeurs aléatoires pour CAMOFOX_API_KEY et CAMOFOX_ADMIN_KEY. Transmets-les au conteneur avec un fichier .env et définis les mêmes valeurs comme variables d'environnement permanentes pour les scripts. Ne les affiche pas.
5. Exécute `bash scripts/check.sh` et corrige ce qu'il signale, jusqu'à ce que toutes les vérifications passent.
6. Teste-la : lance une recherche avec scripts/searxng/searxng.mjs, lis un des résultats avec scripts/smart-extract.mjs et dis-moi comment cela s'est passé.

Demande-moi avant de modifier ou de supprimer un conteneur qui existe déjà.
```

**3. Posez une question :**

> Cherche sur le web les limites actuelles de la réplication logique de PostgreSQL et cite tes sources.

Il n'y a volontairement pas de `docker-compose.yml` prêt à l'emploi : votre agent lit le guide et construit l'installation adaptée à votre système d'exploitation et à votre matériel.

## Ce que votre agent obtient

- **Une seule commande pour lire n'importe quelle page.** Une requête simple passe en premier, et sa réponse n'est gardée que si elle est complète à coup sûr. Les autres pages sont ouvertes avec Camofox, et celles qu'il ne peut pas lire sont réessayées avec CloakBrowser, sans laisser de décision à l'agent.
- **Plus que des pages web.** PDF, flux RSS et Atom, sitemaps, fichiers JSON et CSV. Les 194 pages de la [spécification HTTP](https://www.rfc-editor.org/rfc/rfc9110.pdf) arrivent en un seul appel. Elle peut aussi trouver des images et les enregistrer pour que l'agent les regarde.
- **Plusieurs moteurs de recherche à la fois.** SearXNG les interroge ensemble et signale les résultats trouvés par plusieurs moteurs. Si certains moteurs échouent, la sortie l'indique.
- **Un texte propre.** Les menus, les publicités et les bandeaux de cookies sont retirés quand c'est possible, l'agent y dépense donc moins de tokens.
- **Seulement les lignes utiles.** L'agent peut chercher quelques mots dans une page ou dans un long PDF et ne recevoir que les lignes qui les contiennent.
- **Des échecs visibles.** Une page qui reste bloquée revient avec `ok: false` et la raison, l'agent ne la confond donc pas avec le contenu.
- **Réparation automatique.** Si Camofox ou SearXNG ne répondent plus sur votre machine, les scripts les redémarrent et continuent.
- **Des réponses fondées sur des sources.** La skill demande à l'agent de chercher d'abord, de comparer plusieurs sources et de les citer. Cela réduit les réponses inventées, mais aucun outil ne peut les exclure.

## Comment ça marche

```text
question → SearXNG (cherche) → requête simple (sans navigateur)
  → Camofox (s'il faut un navigateur) → CloakBrowser (seulement si bloqué)
  → réponse avec sources
```

| Outil | Rôle | Fonctionne via |
|---|---|---|
| [SearXNG](https://github.com/searxng/searxng) | Trouve des pages en interrogeant de nombreux moteurs de recherche | Docker, port 8080 |
| Requête simple | Lit les fichiers texte et les pages dont le HTML est déjà complet, sans navigateur | Node.js, avec le paquet npm [linkedom](https://github.com/WebReflection/linkedom) |
| [Camofox](https://github.com/jo-inc/camofox-browser) | Lit les pages qui ont besoin d'un navigateur, avec un navigateur basé sur Firefox, toujours actif | Docker, port 9377 |
| [CloakBrowser](https://github.com/CloakHQ/CloakBrowser) | Réessaie les pages bloquées avec un Chromium furtif, lancé seulement en cas de besoin | Paquet npm |

Pourquoi deux navigateurs ? Camofox reste ouvert et gère la plupart des sites. CloakBrowser repart de zéro à chaque fois, mais franchit certaines protections qui arrêtent Camofox.

Les règles que suit l'agent sont dans [SKILL.md](../SKILL.md) : du texte brut que vous pouvez modifier.

## Comparaison

| | browser-search | API externes de recherche et de scraping | Simple lecture de page |
|---|---|---|---|
| Coût | Gratuit, sur votre matériel | Généralement à l'usage | Gratuit |
| Clé API | Non | Généralement | Non |
| Pages construites en JavaScript | Oui | Généralement | Non |
| Pages bloquées | Réessayées avec un navigateur furtif | Dépend du service | Renvoie l'erreur |
| Qui voit vos recherches | Les moteurs de recherche et les sites | Aussi le fournisseur | Le site |
| Installation | Docker, Node.js, environ 5 Go | Aucune | Aucune |

Une API externe convient mieux si vous faites du scraping à grande échelle ou si vous ne pouvez pas utiliser Docker.

## Limites

- **Certains sites disent quand même non.** Les protections les plus strictes peuvent arrêter les deux navigateurs. Le résultat dépend du site et de votre adresse IP.
- **Les moteurs de recherche peuvent vous ralentir.** Il n'y a pas de quota, mais ils peuvent suspendre une adresse qui envoie trop de requêtes. Le script les espace.
- **Pas de réseaux sociaux.** Instagram, Facebook, TikTok, LinkedIn, X et Reddit exigent une connexion ou bloquent les bots. L'agent utilise seulement ce que montrent les résultats de recherche.
- **Pas de contenus payants ni de connexions.** La skill ne les contourne pas.
- **Presque pas de téléchargements.** Elle lit des pages et des fichiers texte. Les seuls fichiers qu'elle enregistre pour vous sont les images, les captures d'écran et les PDF que vous demandez.

## Sécurité

- **Gardez-la en local.** Publiez les ports Docker uniquement sur `127.0.0.1` et conservez les clés dans des variables d'environnement ou dans un fichier `.env`, jamais sur la ligne de commande.
- **Votre réseau reste privé.** Les requêtes simples et les deux navigateurs refusent les adresses de votre ordinateur et de votre réseau local, même quand un site web y redirige. Les liens cliqués dans un onglet ouvert et les scripts personnalisés ne sont pas vérifiés. Pour lire vos propres pages locales, définissez `BROWSER_SEARCH_ALLOW_LOCAL=1`.
- **Scripts personnalisés.** `cloak-script.mjs` limite les fonctions du navigateur qu'un script peut utiliser, mais pas Node.js. N'exécutez que des scripts auxquels vous faites confiance.
- **Injection de prompt.** Une page web peut contenir un texte écrit pour tromper un agent. Soyez prudent avec les agents qui peuvent aussi agir sur vos fichiers ou vos comptes.
- **Le Chromium de CloakBrowser est propriétaire.** Il est gratuit et sa somme de contrôle est vérifiée au téléchargement, mais son code source n'est pas public.

`bash scripts/audit.sh` vérifie votre installation.

## Référence

<details>
<summary id="install-without-npx-skills"><b>Installer sans <code>npx skills</code></b></summary>

<br>

```bash
git clone https://github.com/Johell1NS/browser-search
cd browser-search
npm install
node -e "import('cloakbrowser').then(c => c.ensureBinary())"
```

Indiquez ensuite à votre agent le fichier `SKILL.md` et donnez-lui le prompt du [Démarrage rapide](#démarrage-rapide).

</details>

<details>
<summary><b>Erreur <code>Cannot find package 'cloakbrowser'</code></b></summary>

<br>

`npx skills add` copie les fichiers de la skill mais n'installe pas ses paquets. Dans le dossier de la skill, exécutez :

```bash
npm install
node -e "import('cloakbrowser').then(c => c.ensureBinary())"
bash scripts/check.sh
```

</details>

<details>
<summary><b>Configuration de SearXNG (obligatoire)</b></summary>

<br>

La sortie JSON de SearXNG est désactivée par défaut, et sans elle le script échoue avec `HTTP 403`. Dans `settings.yml` :

```yaml
use_default_settings: true
server:
  secret_key: "<random>"   # ou définissez SEARXNG_SECRET
  limiter: false           # instance locale : le limiter bloquerait les requêtes JSON du script
search:
  formats: [html, json]
```

Valkey/Redis n'est pas nécessaire. D'autres moteurs, les durées de suspension et les options du conteneur sont dans [docker/setup.md](../docker/setup.md).

</details>

<details>
<summary><b>Variables d'environnement</b></summary>

<br>

| Variable | À quoi elle sert | Valeur par défaut |
|---|---|---|
| `SEARXNG_URL` | SearXNG sur un autre hôte ou port (URL de base ou `.../search`) | `http://127.0.0.1:8080` |
| `CAMOFOX_URL` | Camofox sur un autre hôte ou port | `http://localhost:9377` |
| `CAMOFOX_API_KEY` | Exécution de JavaScript, sessions et nettoyage dans Camofox | aucune |
| `CAMOFOX_ADMIN_KEY` | Redémarrage du navigateur dans Camofox | aucune |
| `CAMOFOX_ACCESS_KEY` | Camofox démarré avec une clé d'accès, qui protège toutes les routes sauf `/health` | aucune |
| `CAMOFOX_CONTAINER` | Conteneur à redémarrer pendant une réparation (Camofox local uniquement) | `camofox-browser` |
| `BROWSER_SEARCH_ALLOW_LOCAL` | `1` permet à l'agent d'ouvrir les pages de votre ordinateur et de votre réseau local | aucune |

</details>

<details>
<summary><b>Pourquoi CloakBrowser reste en version 0.6</b></summary>

<br>

À partir de la 0.7, chaque lancement exige une clé de licence, et la clé gratuite n'autorise qu'une session à la fois. La version 0.6 avec son navigateur gratuit (Chromium 146, 145 sur macOS) n'a pas besoin de clé. C'est une version plus ancienne, les protections récentes peuvent donc la reconnaître plus facilement. La skill masque l'avis "Update available", et `scripts/check.sh` vous avertit si une version plus récente est installée.

</details>

<details>
<summary><b>Pourquoi une skill et pas un serveur MCP ?</b></summary>

<br>

Un serveur MCP place souvent la description de tous ses outils dans le contexte de l'agent dès le départ. Une skill n'ajoute que son nom et une courte description : les instructions complètes sont chargées quand l'agent en a besoin. C'est aussi du texte brut que vous pouvez lire et modifier, sans serveur supplémentaire à faire tourner.

</details>

<details>
<summary><b>Fichiers pour votre agent</b></summary>

<br>

| Fichier | Contenu |
|---|---|
| [SKILL.md](../SKILL.md) | Règles, commandes et options |
| [docker/setup.md](../docker/setup.md) | Installation avec Docker, diagnostic et mises à jour |
| [data/advanced-browsing-reference.md](../data/advanced-browsing-reference.md) | Captures d'écran, clics, sessions, proxys |
| [scripts/check.sh](../scripts/check.sh) | Vérification générale, se termine avec le code 1 si quelque chose ne fonctionne pas |

Les commandes de `SKILL.md` commencent par `exec`, comme dans OpenCode. Les autres agents exécutent la partie `node ...` dans leur propre shell.

</details>

## Participer

[Ouvrez une issue](https://github.com/Johell1NS/browser-search/issues) pour un bug ou un site qui ne fonctionne pas, posez vos questions dans les [Discussions](https://github.com/Johell1NS/browser-search/discussions) ou envoyez une pull request. Les nouveautés sont sur [X](https://x.com/Johell1NS).

## Licence

[MIT](../LICENSE). SearXNG, Camofox et CloakBrowser ont leurs propres licences.
