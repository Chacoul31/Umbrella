// fetch-vendor.mjs — télécharge les bibliothèques tierces dans public/vendor/ (une seule fois), pour que le site
// ne dépende plus du CDN. Umbrella les cherche en premier dans vendor/ et ne retombe sur le CDN que si elles manquent.
//
//   node fetch-vendor.mjs            (les fichiers déjà présents sont conservés ; --force pour tout retélécharger)
//
// Contenu :
//   public/vendor/marked.min.js, purify.min.js, katex.min.js, katex.min.css, fonts/*.woff2, math.min.js,
//   highlight.min.js, atom-one-dark.min.css, transformers.min.js, ort/ (onnxruntime-web WebGPU : .mjs + .wasm)
// Variables : Umbrella_CDN (défaut https://cdn.jsdelivr.net/npm/), Umbrella_CDN_API (défaut https://data.jsdelivr.com/v1/packages/npm/).
import fs from "node:fs";
import path from "node:path";

const CDN = process.env.Umbrella_CDN || "https://cdn.jsdelivr.net/npm/";
const API = process.env.Umbrella_CDN_API || "https://data.jsdelivr.com/v1/packages/npm/";
const OUT = process.env.Umbrella_VENDOR_DIR || "public/vendor";
const FORCE = process.argv.includes("--force");
const ORT_VERSION = "1.23.2";          // à garder identique à ORT_URL dans Umbrella.jsx
const TRANSFORMERS_VERSION = "3.7.2";  // idem TRANSFORMERS_URL
const KATEX = "katex@0.16.9", HLJS = "@highlightjs/cdn-assets@11.9.0";

let total = 0, count = 0;
async function get(url, dest) {
  const file = path.join(OUT, dest);
  if (!FORCE && fs.existsSync(file) && fs.statSync(file).size > 0) { console.log("  = " + dest + " (déjà présent)"); return; }
  const r = await fetch(url);
  if (!r.ok) throw new Error("HTTP " + r.status + " pour " + url);
  const buf = Buffer.from(await r.arrayBuffer());
  if (!buf.length) throw new Error("Fichier vide : " + url);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file + ".part", buf);
  fs.renameSync(file + ".part", file);
  total += buf.length; count++;
  console.log("  + " + dest + " (" + (buf.length / 1024).toFixed(0) + " Ko)");
}
async function listing(pkg) {
  const r = await fetch(API + pkg + "?structure=flat");
  if (!r.ok) throw new Error("Liste des fichiers indisponible : " + pkg + " (HTTP " + r.status + ")");
  return (await r.json()).files.map((f) => f.name);
}

// Bibliothèques d'affichage (mêmes adresses que le repli CDN de Umbrella.jsx)
await get(CDN + "marked/marked.min.js", "marked.min.js");
await get(CDN + "dompurify/dist/purify.min.js", "purify.min.js");
await get(CDN + KATEX + "/dist/katex.min.js", "katex.min.js");
await get(CDN + KATEX + "/dist/katex.min.css", "katex.min.css");
await get(CDN + "mathjs@13.2.0/lib/browser/math.js", "math.min.js");
await get(CDN + HLJS + "/highlight.min.js", "highlight.min.js");
await get(CDN + HLJS + "/styles/atom-one-dark.min.css", "atom-one-dark.min.css");

// Polices de KaTeX (katex.min.css les cherche dans fonts/)
for (const f of (await listing(KATEX)).filter((n) => /^\/dist\/fonts\/[^/]+\.woff2$/.test(n)))
  await get(CDN + KATEX + f.replace("/dist/", "/dist/"), "fonts/" + path.basename(f));

// transformers.js (tokenizer)
await get(CDN + "@huggingface/transformers@" + TRANSFORMERS_VERSION + "/dist/transformers.min.js", "transformers.min.js");

// onnxruntime-web : module WebGPU + ses fichiers wasm
const ortFiles = (await listing("onnxruntime-web@" + ORT_VERSION))
  .filter((n) => /^\/dist\/(ort\.webgpu\.min\.mjs|ort-wasm-simd-threaded[^/]*\.(wasm|mjs))$/.test(n));
if (!ortFiles.some((n) => n.endsWith("ort.webgpu.min.mjs"))) throw new Error("ort.webgpu.min.mjs introuvable dans onnxruntime-web@" + ORT_VERSION);
for (const f of ortFiles) await get(CDN + "onnxruntime-web@" + ORT_VERSION + f.replace(/^\/dist\//, "/dist/"), "ort/" + path.basename(f));

console.log("✔ " + count + " fichier(s) téléchargé(s), " + (total / 1048576).toFixed(1) + " Mo → " + path.resolve(OUT));
