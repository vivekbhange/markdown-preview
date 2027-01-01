# Changelog

## Unreleased

- Fixed: downloads are named after headings in every language, for example `बैठक-के-नोट्स.md` instead of `document.md` (#1). Thanks to @CraftCamp1.

## 0.1.0 (2026-12-01)

First release at https://markdown.vivekbhange.tech.

- Live Markdown editor with split, write-only and preview-only layouts, and scroll sync.
- GitHub Flavored Markdown, footnotes, code highlighting (24 languages), KaTeX maths and Mermaid diagrams (loaded only when used).
- Export to .md, to HTML (copy the markup or download a styled standalone page) and to PDF through the browser's print window.
- Share links that carry the document in the URL fragment, so nothing is uploaded.
- Drafts kept in the browser's local storage; shared documents never overwrite them.
- All output sanitised with DOMPurify; Mermaid runs in strict mode with its theme settings locked.
- Pages: editor, Markdown to HTML, Markdown to PDF, a Markdown cheat sheet with rendered examples, and privacy.
