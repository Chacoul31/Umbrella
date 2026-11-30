// build-standalone.mjs — construit Orion.html : UN seul fichier qui s'ouvre dans le navigateur, sans Vite ni Node.
//
//   node build-standalone.mjs [chat_template.jinja] [Orion.html]
//
// Prérequis : être dans le projet (esbuild, react et react-dom installés : ils le sont avec Vite).
// Le modèle est téléchargé depuis Hugging Face au premier lancement (~850 Mo) puis gardé dans le cache du navigateur.
// Le template de chat (identité, règles) est copié dans la page, dans le bloc <script id="orion-chat-template">.
import { build } from "esbuild";
import fs from "node:fs";
import path from "node:path";

const TEMPLATE = process.argv[2] || [
  "public/models/LiquidAI/LFM2.5-1.2B-Thinking-ONNX/chat_template.jinja",
  "chat_template.jinja",
].find((p) => fs.existsSync(p)) || "";
const OUT = process.argv[3] || "Orion.html";
const MODEL_URL = process.env.ORION_MODEL_URL || "https://huggingface.co/LiquidAI/LFM2.5-1.2B-Thinking-ONNX/resolve/main";

const entry = `
import React from "react";
import { createRoot } from "react-dom/client";
import Orion from "./Orion.jsx";
createRoot(document.getElementById("root")).render(React.createElement(Orion));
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
if (TEMPLATE && fs.existsSync(TEMPLATE)) tpl = fs.readFileSync(TEMPLATE, "utf8");
else console.warn("⚠ Aucun chat_template.jinja trouvé : le template d'origine du modèle sera utilisé (pas d'identité Orion).");
if (/<\/script/i.test(tpl)) throw new Error("Le template ne doit pas contenir </script.");

const icon = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'%3E%3Ccircle cx='50' cy='50' r='48' fill='%230b0704' stroke='%23d4af37' stroke-width='2'/%3E%3Ccircle cx='42' cy='47' r='6' fill='%23d4af37'/%3E%3Ccircle cx='58' cy='47' r='6' fill='%23d4af37'/%3E%3C/svg%3E";

const html = `<!DOCTYPE html>
<html lang="fr" data-theme="or" data-anim="on">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#0b0704">
<title>Orion</title>
<link rel="icon" href="${icon}">
<style>html,body{margin:0;background:#0b0704}#root{min-height:100vh}</style>
</head>
<body>
<div id="root"></div>

<!-- Identité et règles du modèle (équivalent de chat_template.jinja). Modifiez ce bloc puis rechargez la page.
     Laissez-le vide pour utiliser le template d'origine du modèle. -->
<script type="text/plain" id="orion-chat-template">
${tpl}</script>

<script>
window.ORION_STANDALONE = true;
window.ORION_MODEL_URL = ${JSON.stringify(MODEL_URL)};
</script>
<script>${js}</script>
</body>
</html>
`;
fs.writeFileSync(OUT, html);
console.log("✔ " + path.resolve(OUT) + " (" + (html.length / 1048576).toFixed(2) + " Mo) — template : " + (tpl ? TEMPLATE : "aucun"));
