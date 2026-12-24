#!/usr/bin/env node
// Rebuilds the notes site:
//   1. scans the repo for note HTML files (recursively)
//   2. writes the root index.html homepage listing every note
//   3. injects / refreshes a "Back to home" button inside every note
//
// Usage: node scripts/build-notes.mjs            (build)
//        node scripts/build-notes.mjs --check    (fail if output is stale)
// Zero dependencies. Safe to run repeatedly.

import { readdir, readFile, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const HOME_FILE = path.join(ROOT, 'index.html');
const IGNORED_DIRS = new Set(['.git', 'node_modules', 'scripts', '.github', '.vscode']);
const BACK_HOME_START = '<!-- uiunotes:back-home:start -->';
const BACK_HOME_END = '<!-- uiunotes:back-home:end -->';
const BACK_HOME_PATTERN = new RegExp(
  `\\n?${BACK_HOME_START}[\\s\\S]*?${BACK_HOME_END}\\n?`,
  'g'
);

const escapeHtml = (value) =>
  value.replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));

const decodeEntities = (value) =>
  value
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");

const toPosix = (value) => value.split(path.sep).join('/');

const encodeHref = (relativePath) =>
  toPosix(relativePath)
    .split('/')
    .map((segment) => encodeURIComponent(segment))
    .join('/');

const titleFromHtml = (html, fallback) => {
  const match = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const title = match ? decodeEntities(match[1]).replace(/\s+/g, ' ').trim() : '';
  return title || fallback;
};

const descriptionFromHtml = (html) => {
  const match = html.match(/<meta\s+name=["']description["']\s+content=["']([^"']*)["']/i);
  return match ? decodeEntities(match[1]).trim() : '';
};

async function collectNotes(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const notes = [];

  for (const entry of entries) {
    const fullPath = path.join(directory, entry.name);

    if (entry.isDirectory()) {
      if (IGNORED_DIRS.has(entry.name)) continue;
      notes.push(...(await collectNotes(fullPath)));
      continue;
    }

    if (!entry.isFile() || !entry.name.toLowerCase().endsWith('.html')) continue;
    if (path.resolve(fullPath) === HOME_FILE) continue;

    const html = await readFile(fullPath, 'utf8');
    const relativePath = path.relative(ROOT, fullPath);
    const [group = 'Notes', ...rest] = toPosix(relativePath).split('/');
    const fileName = rest.join('/');

    notes.push({
      group,
      fileName,
      relativePath,
      href: encodeHref(relativePath),
      homeHref: rest.length > 1 ? '../'.repeat(rest.length) + 'index.html' : 'index.html',
      title: titleFromHtml(html, fileName.replace(/\.html$/i, '')),
      description: descriptionFromHtml(html),
    });
  }

  return notes.sort((a, b) =>
    a.group.localeCompare(b.group, undefined, { numeric: true }) ||
    a.title.localeCompare(b.title, undefined, { numeric: true })
  );
}

function backHomeBlock(homeHref) {
  return `${BACK_HOME_START}
<a href="${homeHref}" class="uiunotes-back-home" aria-label="Back to home">&#8592; Home</a>
<style>
.uiunotes-back-home{position:fixed;right:16px;bottom:16px;z-index:2147483000;display:inline-flex;align-items:center;gap:6px;padding:10px 16px;border-radius:999px;background:#161b22;color:#e6edf3;border:1px solid rgba(255,255,255,.18);box-shadow:0 6px 18px rgba(0,0,0,.35);font:600 14px/1 -apple-system,BlinkMacSystemFont,'Segoe UI',system-ui,sans-serif;text-decoration:none;opacity:.92;transition:opacity .15s,transform .12s}
.uiunotes-back-home:hover{opacity:1;transform:translateY(-1px)}
@media (max-width:600px){.uiunotes-back-home{right:12px;bottom:12px;padding:12px 18px;font-size:15px}}
</style>
${BACK_HOME_END}
`;
}

function injectBackHome(html, homeHref) {
  const block = backHomeBlock(homeHref);
  const cleaned = html.replace(BACK_HOME_PATTERN, '');
  const bodyMatch = cleaned.match(/<body[^>]*>/i);
  if (!bodyMatch) return cleaned;

  const insertAt = bodyMatch.index + bodyMatch[0].length;
  return cleaned.slice(0, insertAt) + '\n' + block + cleaned.slice(insertAt);
}

function buildHome(notes) {
  const groups = new Map();
  for (const note of notes) {
    if (!groups.has(note.group)) groups.set(note.group, []);
    groups.get(note.group).push(note);
  }

  const sections = [...groups.entries()]
    .map(([group, groupNotes]) => {
      const cards = groupNotes
        .map(
          (note) => `        <a class="card" href="${note.href}">
          <span class="card-title">${escapeHtml(note.title)}</span>
          <span class="card-meta">${escapeHtml(note.fileName)}</span>
          ${note.description ? `<span class="card-desc">${escapeHtml(note.description)}</span>` : ''}
        </a>`
        )
        .join('\n');

      return `      <section class="group" data-group>
        <h2>${escapeHtml(group)} <span class="count">${groupNotes.length}</span></h2>
        <div class="cards">
${cards}
        </div>
      </section>`;
    })
    .join('\n\n');

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>UIU Notes</title>
<meta name="description" content="All UIU study notes in one place.">
<style>
:root {
  --bg: #0f1117;
  --surface-1: #161b22;
  --surface-2: #1e2631;
  --border: rgba(255,255,255,0.08);
  --border-strong: rgba(255,255,255,0.16);
  --text-primary: #e6edf3;
  --text-secondary: #8b949e;
  --text-muted: #6e7681;
  --accent: #79c0ff;
  --font-sans: -apple-system, BlinkMacSystemFont, 'Segoe UI', system-ui, sans-serif;
  --font-mono: 'SF Mono', 'Fira Code', 'Cascadia Code', Consolas, monospace;
}
*, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
html { -webkit-text-size-adjust: 100%; }
body {
  background: var(--bg);
  color: var(--text-primary);
  font-family: var(--font-sans);
  min-height: 100vh;
  padding: 2.5rem 1.25rem 4rem;
  max-width: 900px;
  margin: 0 auto;
}
header { margin-bottom: 1.75rem; }
h1 { font-size: clamp(22px, 5vw, 30px); font-weight: 600; letter-spacing: -0.01em; }
.subtitle { margin-top: 6px; font-size: 14px; color: var(--text-muted); }
.search {
  width: 100%;
  margin-bottom: 2rem;
  padding: 12px 14px;
  font: inherit;
  font-size: 16px;
  color: var(--text-primary);
  background: var(--surface-1);
  border: 1px solid var(--border);
  border-radius: 10px;
  outline: none;
}
.search:focus { border-color: var(--accent); }
.group { margin-bottom: 2.25rem; }
.group h2 {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 0.75rem;
  font-size: 12px;
  font-weight: 600;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--text-muted);
}
.count {
  font-size: 10.5px;
  padding: 2px 7px;
  border-radius: 20px;
  border: 1px solid var(--border);
  color: var(--text-muted);
  background: var(--surface-2);
}
.cards { display: grid; gap: 10px; grid-template-columns: 1fr; }
@media (min-width: 680px) { .cards { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
.card {
  display: flex;
  flex-direction: column;
  gap: 5px;
  padding: 1rem 1.1rem;
  text-decoration: none;
  background: var(--surface-1);
  border: 1px solid var(--border);
  border-radius: 10px;
  transition: border-color .15s, background .15s, transform .12s;
}
.card:hover, .card:focus-visible { background: var(--surface-2); border-color: var(--border-strong); transform: translateY(-1px); }
.card-title { font-size: 15px; font-weight: 500; color: var(--text-primary); line-height: 1.4; }
.card-meta { font-size: 11px; color: var(--text-muted); font-family: var(--font-mono); word-break: break-word; }
.card-desc { font-size: 12.5px; color: var(--text-secondary); line-height: 1.55; }
.empty { display: none; margin-top: 2rem; font-size: 14px; color: var(--text-muted); text-align: center; }
footer { margin-top: 3rem; font-size: 11.5px; color: var(--text-muted); text-align: center; }
</style>
</head>
<body>
  <header>
    <h1>UIU Notes</h1>
    <p class="subtitle">${notes.length} notes across ${groups.size} folders &mdash; tap any note to open it.</p>
  </header>

  <input class="search" id="search" type="search" placeholder="Search notes..." aria-label="Search notes" autocomplete="off">

  <main id="notes">
${sections}
  </main>
  <p class="empty" id="empty">No notes match your search.</p>

  <footer>UIU &middot; CSE &middot; generated by scripts/build-notes.mjs</footer>

<script>
(function () {
  var search = document.getElementById('search');
  var groups = Array.prototype.slice.call(document.querySelectorAll('[data-group]'));
  var empty = document.getElementById('empty');

  function filter() {
    var term = search.value.trim().toLowerCase();
    var visible = 0;

    groups.forEach(function (group) {
      var cards = Array.prototype.slice.call(group.querySelectorAll('.card'));
      var shown = 0;
      cards.forEach(function (card) {
        var match = !term || card.textContent.toLowerCase().indexOf(term) !== -1;
        card.style.display = match ? '' : 'none';
        if (match) shown++;
      });
      group.style.display = shown ? '' : 'none';
      visible += shown;
    });

    empty.style.display = visible ? 'none' : 'block';
  }

  search.addEventListener('input', filter);
})();
</script>
</body>
</html>
`;
}

async function writeIfChanged(filePath, content) {
  const current = existsSync(filePath) ? await readFile(filePath, 'utf8') : null;
  if (current === content) return false;
  await writeFile(filePath, content, 'utf8');
  return true;
}

const checkOnly = process.argv.includes('--check');
const notes = await collectNotes(ROOT);
const home = buildHome(notes);
const pending = [];

if (!checkOnly && (await writeIfChanged(HOME_FILE, home))) pending.push('index.html');

for (const note of notes) {
  const filePath = path.join(ROOT, note.relativePath);
  const html = await readFile(filePath, 'utf8');
  const updated = injectBackHome(html, note.homeHref);
  if (checkOnly) {
    if (updated !== html) pending.push(note.relativePath);
  } else if (await writeIfChanged(filePath, updated)) {
    pending.push(note.relativePath);
  }
}

if (checkOnly) {
  if (pending.length) {
    console.error(`Stale files (run "node scripts/build-notes.mjs"):\n  ${pending.join('\n  ')}`);
    process.exit(1);
  }
  console.log(`Up to date. ${notes.length} notes.`);
} else {
  console.log(`Built homepage with ${notes.length} notes.`);
  console.log(pending.length ? `Updated:\n  ${pending.join('\n  ')}` : 'No files changed.');
}
