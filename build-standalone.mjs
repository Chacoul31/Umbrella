// build-standalone.mjs — construit le site statique d'Umbrella (GitHub Pages, serveur statique, ou double-clic).
//
//   node build-standalone.mjs [--embed-template] [--out dist] [--src public/models/LiquidAI/LFM2.5-1.2B-Thinking-ONNX] [--jsx src/Umbrella.jsx]
//
// Résultat :
//   dist/index.html                       l'application (React inclus)
//   dist/model/config.json                ┐
//   dist/model/generation_config.json     │ petits fichiers du modèle, hébergés AVEC votre site
//   dist/model/tokenizer.json             │ (copiés depuis --src ; chat_template.jinja et
//   dist/model/tokenizer_config.json      │ tokenizer_config.json du dossier courant passent avant)
//   dist/model/chat_template.jinja        ┘
//   dist/.nojekyll
// Les poids (onnx/model_q4.onnx*, ~850 Mo) restent sur Hugging Face : trop gros pour GitHub.
//
// Variables : Umbrella_MODEL_URL (poids, défaut Hugging Face), Umbrella_CONFIG_URL (petits fichiers, défaut "model").
// Prérequis : esbuild, react et react-dom installés (ils le sont avec Vite).
import { build } from "esbuild";
import fs from "node:fs";
import path from "node:path";

const args = process.argv.slice(2);
const flag = (n) => args.includes(n);
const opt = (n, d) => { const i = args.indexOf(n); return i >= 0 && args[i + 1] ? args[i + 1] : d; };
const OUT = opt("--out", "dist");
const SRC = opt("--src", "public/models/Umbrella");
const EMBED = flag("--embed-template");
const JSX = opt("--jsx", fs.existsSync("src/Umbrella.jsx") ? "src/Umbrella.jsx" : "Umbrella.jsx");
if (!fs.existsSync(JSX)) throw new Error("Umbrella.jsx introuvable : " + JSX);
const MODEL_URL = process.env.Umbrella_MODEL_URL || "https://huggingface.co/LiquidAI/LFM2.5-1.2B-Thinking-ONNX/resolve/main";
const CONFIG_URL = process.env.Umbrella_CONFIG_URL || "model";

// 1) petits fichiers du modèle -> dist/model/
const SMALL = ["config.json", "generation_config.json", "tokenizer.json", "tokenizer_config.json", "chat_template.jinja", "special_tokens_map.json", "added_tokens.json"];
const OVERRIDE = ["tokenizer_config.json", "chat_template.jinja"]; // vos versions (dossier courant) passent avant celles de --src
fs.mkdirSync(path.join(OUT, "model"), { recursive: true });
const copied = [];
for (const f of SMALL) {
  const local = OVERRIDE.includes(f) && fs.existsSync(f) ? f : null;
  const from = local || (fs.existsSync(path.join(SRC, f)) ? path.join(SRC, f) : null);
  if (!from) continue;
  fs.copyFileSync(from, path.join(OUT, "model", f));
  copied.push(f + (local ? " (votre version)" : ""));
}
for (const need of ["config.json", "tokenizer.json", "tokenizer_config.json"]) {
  if (!fs.existsSync(path.join(OUT, "model", need))) throw new Error("Fichier manquant : " + need + " (cherché dans le dossier courant et dans " + SRC + ")");
}
try { JSON.parse(fs.readFileSync(path.join(OUT, "model", "tokenizer_config.json"), "utf8")); }
catch (e) { throw new Error("tokenizer_config.json n'est pas du JSON valide : " + e.message); }
const hasTpl = fs.existsSync(path.join(OUT, "model", "chat_template.jinja"));
if (!hasTpl) console.warn("⚠ Pas de chat_template.jinja : le template du tokenizer_config.json sera utilisé.");

// 2) application
const entry = `
import React from "react";
import { createRoot } from "react-dom/client";
import Umbrella from ${JSON.stringify(path.resolve(JSX))};
createRoot(document.getElementById("root")).render(React.createElement(Umbrella));
`;
const r = await build({
  stdin: { contents: entry, resolveDir: process.cwd(), loader: "jsx", sourcefile: "entry.jsx" },
  bundle: true, write: false, minify: true, format: "iife", target: "es2020",
  loader: { ".jsx": "jsx" },
  define: { "process.env.NODE_ENV": '"production"' },
  logLevel: "warning",
});
const js = r.outputFiles[0].text.replace(/<\/script/gi, "<\\/script");

let tpl = "";
if (EMBED && hasTpl) tpl = fs.readFileSync(path.join(OUT, "model", "chat_template.jinja"), "utf8");
if (/<\/script/i.test(tpl)) throw new Error("Le template ne doit pas contenir </script.");

const icon = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'%3E%3Ccircle cx='50' cy='50' r='48' fill='%230b0704' stroke='%23d4af37' stroke-width='2'/%3E%3Ccircle cx='42' cy='47' r='6' fill='%23d4af37'/%3E%3Ccircle cx='58' cy='47' r='6' fill='%23d4af37'/%3E%3C/svg%3E";

const html = `<!DOCTYPE html>
<html lang="fr" data-theme="or" data-anim="on">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#0b0704">
<title>Umbrella</title>
<link rel="icon" href="${icon}">
<style>html,body{margin:0;background:#0b0704}#root{min-height:100vh}</style>
</head>
<body>
<div id="root"></div>

<!-- Facultatif : un template écrit ici (construit avec --embed-template) passe AVANT model/chat_template.jinja. Vide = on lit le fichier. -->
<script type="text/plain" id="Umbrella-chat-template">
${tpl}</script>

<script>
window.Umbrella_STANDALONE = true;
window.Umbrella_MODEL_URL = ${JSON.stringify(MODEL_URL)};   // poids (gros fichiers)
window.Umbrella_CONFIG_URL = ${JSON.stringify(CONFIG_URL)};  // config, tokenizer, chat_template (relatif à cette page)
</script>
<script>${js}</script>
</body>
</html>
`;
fs.writeFileSync(path.join(OUT, "index.html"), html);
fs.writeFileSync(path.join(OUT, ".nojekyll"), "");
console.log("✔ " + path.resolve(OUT, "index.html") + " (" + (html.length / 1048576).toFixed(2) + " Mo)");
console.log("  model/ : " + copied.join(", "));
console.log("  poids  : " + MODEL_URL);
