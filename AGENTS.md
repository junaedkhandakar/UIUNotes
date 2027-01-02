# AGENTS.md

Guidance for agents (and humans) working in this repository.

## What this repo is

A static, dependency-free site that holds UIU study notes. It is published with
GitHub Pages from the repository root. There is **no build step** — every file is
plain HTML/CSS/JS and is edited by hand.

## Structure

```
index.html                       homepage — one card per subject
DataMining/index.html            CSE 4891 Data Mining hub, links to 3 notes
DataMining/*.html                Data Mining notes
Mad/index.html                   "Junaed's Notes" — MAD hub, links to 5 notes
Mad/*.html                       the five MAD notes
Os lab/*.html                    OS Lab notes
Vector/index.html                MATH 2201 Vector hub, links to 2 notes
Vector/*.html                    Vector notes
```

`Mad/index.html`, `DataMining/index.html`, and `Vector/index.html` are hub pages: the homepage shows a
single card per subject, and each hub lists its individual notes. The notes' own
`← Home` link points back at their hub.

## Adding a note

1. Drop the `.html` file in the right folder. Keep it self-contained: inline
   `<style>` and `<script>`, relative asset paths only, and
   `<meta name="viewport" content="width=device-width, initial-scale=1.0">`.
2. Link it from the hub page of its folder (`Mad/index.html`, `DataMining/index.html`, etc.).
   The root homepage lists subjects, not individual files — only add a card
   there when a whole new subject folder appears.
3. Give it a meaningful `<title>`; it is what shows in the browser tab.

## Removing a note

Delete the file **and** remove its card from the hub page. Never leave a link
pointing at a file that no longer exists.

## Mobile requirements

Every page must be usable at 360px wide. Before finishing, check that the page
has: a viewport meta tag, at least one `@media` breakpoint, tables inside a
scrolling wrapper (`overflow-x: auto`), and body text at 16px or larger.

## Verification before you finish

- Every `href` in the homepage and in each hub page resolves to a file on disk.
- No page shows two "home" links that go to different places.
- Open the homepage and any page you touched at ~360px and at desktop width and
  confirm the layout, cards and links work.

## Conventions

- No build tooling, frameworks, or npm dependencies. Do not add any.
- `.nojekyll` is intentional — it makes GitHub Pages serve the files as-is.
- Commit messages: imperative, one line, e.g. `Add Vector midterm note`.
