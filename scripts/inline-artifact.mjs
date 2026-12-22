#!/usr/bin/env node
/**
 * Aimlab Studio — generatore di artefatto HTML singolo.
 *
 * Incorpora nel file HTML di build TUTTI gli asset locali ancora esterni
 * (immagini in public/ copiate da Vite, ecc.) come data URI base64.
 * JS e CSS sono già inline grazie a vite-plugin-singlefile.
 *
 * Uso:
 *   node scripts/inline-artifact.mjs [inputHtml] [outputFile]
 * Default:
 *   inputHtml  = dist/index.html
 *   outputFile = aimlab-studio.html  (radice del progetto)
 */
import { readFileSync, writeFileSync, existsSync, statSync } from "node:fs";
import { dirname, resolve, relative, extname } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const input = resolve(root, process.argv[2] ?? "dist/index.html");
const output = resolve(root, process.argv[3] ?? "aimlab-studio.html");

const MIME = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".avif": "image/avif",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".bmp": "image/bmp",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".ttf": "font/ttf",
  ".otf": "font/otf",
  ".eot": "application/vnd.ms-fontobject",
  ".mp4": "video/mp4",
  ".webm": "video/webm",
  ".mp3": "audio/mpeg",
  ".wav": "audio/wav",
};

if (!existsSync(input)) {
  console.error(`✗ File di input non trovato: ${relative(root, input)}`);
  console.error("  Esegui prima `npm run build`.");
  process.exit(1);
}

const inlined = new Set();

function inlineAsset(ref, baseDir) {
  const clean = ref.trim().split(/[?#]/)[0];
  if (
    !clean ||
    clean.startsWith("data:") ||
    clean.startsWith("blob:") ||
    clean.startsWith("#") ||
    clean.startsWith("mailto:") ||
    clean.startsWith("tel:") ||
    /^[a-z][a-z0-9+.-]*:/i.test(clean) // http(s), protocol-relative gestito sotto
  ) {
    return ref;
  }
  if (clean.startsWith("//")) return ref; // URL protocol-relative

  // Gli asset con base "/" (default di Vite) vengono risolti nella root di dist.
  const candidate = clean.startsWith("/")
    ? resolve(root, "dist", clean.slice(1))
    : resolve(baseDir, clean);

  if (!existsSync(candidate) || !statSync(candidate).isFile()) return ref;

  const mime = MIME[extname(candidate).toLowerCase()] ?? "application/octet-stream";
  const b64 = readFileSync(candidate).toString("base64");
  inlined.add(relative(root, candidate));
  return `data:${mime};base64,${b64}`;
}

let html = readFileSync(input, "utf8");
const baseDir = dirname(input);

// Attributi <tag src="..."> / <tag href="...">
html = html.replace(
  /\b(src|href)\s*=\s*(["'])([^"']+)\2/gi,
  (match, attr, quote, value) => {
    const next = inlineAsset(value, baseDir);
    return next === value ? match : `${attr}=${quote}${next}${quote}`;
  },
);

// Riferimenti CSS url(...)
html = html.replace(
  /url\(\s*(["']?)([^"')]+)\1\s*\)/gi,
  (match, quote, value) => {
    const next = inlineAsset(value, baseDir);
    return next === value ? match : `url("${next}")`;
  },
);

writeFileSync(output, html);

const kb = (Buffer.byteLength(html, "utf8") / 1024).toFixed(1);
console.log(`✓ ${relative(root, output)} — ${kb} kB`);
if (inlined.size) {
  for (const f of inlined) console.log(`  • inline: ${f}`);
} else {
  console.log("  • nessun asset locale esterno da incorporare");
}
