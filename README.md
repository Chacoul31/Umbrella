# Orion

Assistant de chat qui tourne **entièrement dans le navigateur** : le modèle
[LiquidAI LFM2.5-1.2B-Thinking](https://huggingface.co/LiquidAI/LFM2.5-1.2B-Thinking-ONNX) (ONNX, q4) est exécuté en WebGPU par
onnxruntime-web. Aucune donnée n'est envoyée à un service de chat : les conversations restent dans le `localStorage` du navigateur.

L'application est un **seul fichier React** (`Orion.jsx`). Un petit serveur Node (plugins Vite, sans dépendance supplémentaire)
fournit la recherche web, le téléchargement du modèle et l'exécution de code. Un pont optionnel relie Orion à Telegram.

> Un modèle de 1,2 milliard de paramètres se trompe facilement. Orion limite le problème avec du code déterministe
> (calcul exact, citations de rôles, algèbre linéaire) et des sources web lues pour de vrai, mais il peut rester faux.
> Vérifiez ce qui compte.

## Fonctionnalités

- **Chat local** en streaming, avec affichage du raisonnement (`<think>`) repliable.
- **Recherche web** (bouton 🌐, désactivé par défaut) : le serveur classe la question, cherche, lit les pages, classe les paragraphes
  (BM25) et donne au modèle un contexte court avec ses sources. Sans le bouton, le modèle répond seul.
- **Calculs exacts** : arithmétique, dérivées, algèbre linéaire (matrices, valeurs propres) en rationnels exacts, sans passer par le modèle.
- **Exécution de code JavaScript** (bouton ▶ sous les blocs `js`) dans un bac à sable Node. Désactivée par défaut.
- **Mémoire durable** : faits retenus sur l'utilisateur, consultables et effaçables dans le panneau Mémoire.
- **Point de contrôle de conversation** : un état de la conversation construit sans le modèle, pour qu'il ne perde pas le fil.
- **Pont Telegram** : discutez avec le modèle chargé dans l'onglet Orion, en streaming, depuis Telegram.
- Thèmes, taille de police, import/export de conversations, impression, lecture vocale.

## Prérequis

- **Node.js 20 ou plus récent**.
- Un navigateur avec **WebGPU** (Chrome ou Edge récents) et une carte graphique capable de charger environ 850 Mo de poids.
- Une connexion Internet au premier lancement (téléchargement du modèle, puis bibliothèques via CDN).

## Installation

```bash
npm install
npm run dev
```

Ouvrez l'adresse affichée par Vite (en général `http://localhost:5173`). Au premier lancement, le modèle est téléchargé dans
`public/models/LiquidAI/LFM2.5-1.2B-Thinking-ONNX/` (config, tokenizer et `model_q4.onnx_data`, environ 850 Mo), puis chargé en mémoire GPU
(1 à 2 minutes la première fois).

### Brancher les plugins dans `vite.config.js`

```js
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import webSearch from "./server/vite-plugin-websearch.js";
import { modelDownloaderPlugin } from "./server/modelDownloader.js";

export default defineConfig({
  plugins: [react(), webSearch(), modelDownloaderPlugin()],
});
```

## Version autonome (site statique, sans Vite ni Node)

`node build-standalone.mjs` construit un dossier `dist/` prêt pour GitHub Pages ou tout hébergement statique :

```
dist/index.html                  l'application (React inclus)
dist/model/config.json           ┐
dist/model/generation_config.json│ petits fichiers du modèle, hébergés AVEC votre site
dist/model/tokenizer.json        │ (copiés depuis public/models/…, option --src)
dist/model/tokenizer_config.json │ vos versions de tokenizer_config.json et
dist/model/chat_template.jinja   ┘ chat_template.jinja (dossier courant) passent avant
dist/.nojekyll
```

- **Poids** : restent sur Hugging Face (`ORION_MODEL_URL`, par défaut `…/resolve/main`). Trop gros pour GitHub (limite de 100 Mo par fichier).
  Téléchargés au premier lancement (~850 Mo, avec progression), puis gardés dans le cache du navigateur (Cache API, HTTPS seulement).
- **Config, tokenizer et template** : lus depuis `model/` sur *votre* site (`ORION_CONFIG_URL`, par défaut `model`, relatif à la page).
  Modifier `model/chat_template.jinja` suffit : aucune reconstruction nécessaire, rechargez la page.
- **Template intégré** (facultatif) : `node build-standalone.mjs --embed-template` copie le template dans `index.html`
  (bloc `orion-chat-template`) ; il passe alors avant `model/chat_template.jinja`.
- **Indisponible dans cette version** (demande le serveur Node) : recherche web 🌐, exécution de code ▶, pont Telegram.
  Calculs exacts, mémoire durable et point de contrôle fonctionnent.
- onnxruntime-web et les bibliothèques d'affichage (marked, KaTeX…) viennent d'un CDN : connexion Internet nécessaire.
- Servez en `http(s)` : en `file://` le navigateur bloque la lecture de `model/` et n'a pas de Cache API.

Publication sur GitHub Pages : poussez le contenu de `dist/` (ou configurez Pages sur ce dossier).

## Structure du dépôt

```
orion/
├─ index.html                  page de développement (Vite)
├─ package.json                scripts : dev, build, preview, telegram
├─ vite.config.js              plugins : recherche web + téléchargeur de modèle
├─ build-standalone.mjs        construit dist/ (site statique pour GitHub Pages)
├─ chat_template.jinja         VOTRE template (identité, règles) : passe avant celui du modèle
├─ tokenizer_config.json       votre config du tokenizer (JSON valide), copiée dans dist/model/
├─ .env.example                BRAVE_API_KEY, ORION_RUN, ORION_RUN_DIR  (copier en .env, jamais commité)
├─ README.md
├─ .gitignore
├─ .github/workflows/pages.yml publication automatique sur GitHub Pages à chaque push
├─ src/
│  ├─ main.jsx                 point d'entrée
│  └─ Orion.jsx                toute l'interface + le worker du modèle
├─ server/
│  ├─ vite-plugin-websearch.js routes /__web/search, /__web/context, /__web/agent, /__run
│  └─ modelDownloader.js       téléchargement du modèle en développement (/__model/download)
├─ bridge/
│  ├─ telegram.js              pont Telegram ⇄ Orion (optionnel)
│  └─ .env.telegram.example
└─ public/
   ├─ icons/
   └─ models/LiquidAI/LFM2.5-1.2B-Thinking-ONNX/
      ├─ config.json, generation_config.json      ┐ versionnés dans git
      ├─ tokenizer.json, tokenizer_config.json    │ (copiés dans dist/model/ par le build)
      ├─ chat_template.jinja                      ┘
      └─ onnx/model_q4.onnx, model_q4.onnx_data   NON versionnés (850 Mo, ignorés par .gitignore)
```

Généré et ignoré par git : `node_modules/`, `dist/` (le site publié), `.env`, `sandbox/`.

## Identité et règles du modèle : `chat_template.jinja`

Le nom, la langue et les règles d'Orion ne sont **pas** dans le code JSX. Ils sont dans le début de `chat_template.jinja` :

- `ident_rules` : texte ajouté au message système.
- `ident_reminder` : rappel ajouté à la fin du dernier message de l'utilisateur.

Règles d'édition :

- Chaque texte reste sur **une seule ligne**, sans guillemet double `"` à l'intérieur. Les retours à la ligne s'écrivent `\n`.
- `chat_template.jinja` a la **priorité** sur la clé `chat_template` de `tokenizer_config.json`. Modifiez uniquement le `.jinja`.
- Après une modification, rechargez la page avec **Ctrl+Maj+R** et ouvrez une nouvelle conversation.
- Le modèle peut quand même se laisser influencer par un message insistant (changement de nom, demande de prompt). Un petit modèle
  suit surtout la dernière consigne ; évitez les règles qui lui disent d'accepter ce que l'utilisateur affirme.

### Le téléchargeur ne doit pas écraser vos modifications

`server/modelDownloader.js` compare les tailles locales à celles de Hugging Face. Les fichiers listés dans `USER_FILES`
(`tokenizer_config.json` et `chat_template.jinja`) sont **conservés tels quels** s'ils existent. Pour revenir à la version d'origine,
supprimez le fichier : il sera retéléchargé au prochain lancement.

## Recherche web

Le bouton 🌐 de la zone de saisie active la recherche pour le message suivant. Sources, dans l'ordre :

1. **Brave Search**, si `BRAVE_API_KEY` est défini (recommandé : DuckDuckGo bloque souvent les requêtes automatiques avec un captcha).
2. **DuckDuckGo** (page HTML, sans clé).
3. **Wikipédia** et **MDN** en renfort selon le type de question.

Le serveur ne lit que des pages publiques (les adresses locales et privées sont refusées).

## Exécution de code (bouton ▶)

Désactivée par défaut. Pour l'activer, dans `.env` :

```
ORION_RUN=1
# Dossier lisible par le code exécuté (lecture seule). Vide = aucun accès aux fichiers.
ORION_RUN_DIR=./sandbox
```

Le code s'exécute dans un processus Node avec le modèle de permissions (`--permission`, lecture seule sur `ORION_RUN_DIR`),
avec limite de durée. Le réseau n'est pas bloqué par ce mécanisme : n'activez cette option que sur une machine de confiance.

## Pont Telegram (optionnel)

```
Telegram ──► telegram.js ──WebSocket local──► page Orion (modèle chargé) ──► réponse en streaming
```

1. Créez un bot avec **@BotFather** et récupérez le jeton.
2. Installez la dépendance : `npm i ws`.
3. Dans `.env` :

   ```
   TELEGRAM_BOT_TOKEN=123456:ABC...
   ALLOWED_IDS=12345678
   ORION_WS_PORT=5174
   ORION_ORIGINS=http://localhost:5173,http://127.0.0.1:5173
   ```

4. Lancez `npm run dev`, ouvrez l'onglet Orion (modèle chargé), puis `npm run telegram`.

Sans `ALLOWED_IDS`, le bot refuse tout le monde et affiche l'identifiant de l'expéditeur dans la console et dans le chat, pour que vous le
recopiez dans `.env` (liste séparée par des virgules). Le WebSocket n'accepte que les origines listées dans `ORION_ORIGINS`, et une seule
connexion à la fois. Pour désactiver le pont côté interface, mettez `BRIDGE_URL = ""` dans `Orion.jsx`.

## Réglages principaux (haut de `Orion.jsx`)

| Constante | Rôle |
| --- | --- |
| `MODEL_ID` / `MODEL_PATH` | Modèle utilisé et dossier local où il est servi. |
| `ORT_URL`, `TRANSFORMERS_URL` | Bibliothèques chargées par le worker (CDN, ou copie locale). |
| `USE_CONTEXT_SERVER` | `true` : le serveur Node prépare le contexte web ; `false` : ancien fonctionnement à règles. |
| `BRIDGE_URL` | Adresse du pont Telegram ; `""` pour le désactiver. |
| `HAS_SERVER` | `false` : le modèle tourne dans le navigateur. |

## Variables d'environnement (`.env`)

| Variable | Rôle |
| --- | --- |
| `BRAVE_API_KEY` | Clé Brave Search (facultative, jamais dans le code du navigateur). |
| `ORION_RUN`, `ORION_RUN_DIR` | Activation et dossier lisible du bouton ▶. |
| `TELEGRAM_BOT_TOKEN` | Jeton du bot Telegram. |
| `ALLOWED_IDS` | Identifiants Telegram autorisés, séparés par des virgules. |
| `ORION_WS_PORT`, `ORION_ORIGINS` | Port et origines autorisées du pont. |

Ne publiez jamais votre `.env`.

## Dépannage

- **Page blanche** : ouvrez la console (F12) et le terminal Vite, la première erreur rouge indique le fichier fautif. Causes déjà
  rencontrées : un identifiant déclaré deux fois, ou des composants React renommés en minuscules (`<orionApp />` au lieu de `<OrionApp />`).
- **« WebGPU indispo »** : utilisez Chrome ou Edge récents, et vérifiez `chrome://gpu`.
- **Le template revient à l'original** : vérifiez que `server/modelDownloader.js` contient `USER_FILES`, et que `chat_template.jinja`
  existe dans le dossier du modèle.
- **Le template ne se charge pas** : un `tokenizer_config.json` doit rester du JSON valide (chaque `"` et chaque retour à la ligne échappés
  dans `chat_template`). Le plus sûr est de ne modifier que le `.jinja`.
- **La recherche web ne renvoie rien** : définissez `BRAVE_API_KEY`.
- **Le pont Telegram ne répond pas** : vérifiez que l'onglet Orion est ouvert avec le modèle chargé et que `ORION_ORIGINS` contient
  l'adresse exacte de la page.
