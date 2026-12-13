// Copies only the files that should be served into dist/, for hosts that take a folder upload
// (for example: npx wrangler pages deploy dist --project-name <name> --branch main).
// It leaves out node_modules, git data, scripts, content sources and package files.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'dist');
const FILES = ['index.html', 'main.css', 'robots.txt', 'sitemap.xml', '_headers'];
const DIRS = ['assets', 'blog'];

fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });
for (const f of FILES) fs.copyFileSync(path.join(ROOT, f), path.join(OUT, f));
for (const d of DIRS) fs.cpSync(path.join(ROOT, d), path.join(OUT, d), { recursive: true });

let count = 0, bytes = 0;
(function walk(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p); else { count++; bytes += fs.statSync(p).size; }
  }
})(OUT);
console.log(`dist/ ready: ${count} files, ${(bytes / 1024).toFixed(0)} KB`);
