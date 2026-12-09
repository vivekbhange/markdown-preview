# Markdown Preview

**A free Markdown editor with live preview that runs entirely in your browser.**
Tables, task lists, code highlighting, maths and diagrams. Export to HTML or PDF, or share by short link. Your writing stays in your browser unless you share it, and shares are encrypted first.

**Live:** https://markdown.vivekbhange.tech

## What it does

- **Live preview** as you type, side by side, or switch to write-only or preview-only (phones start in write mode).
- **GitHub Flavored Markdown:** tables with alignment, task lists, strikethrough, autolinks, plus footnotes.
- **Code highlighting** for 24 common languages with highlight.js.
- **Maths** with KaTeX: `$inline$` and `$$block$$`.
- **Diagrams** with Mermaid in ` ```mermaid ` blocks. Mermaid is only downloaded when a document uses it.
- **Export:** download `.md`, copy the HTML, download a styled standalone `.html` page, or save as PDF through the browser's print window.
- **Short share links** (`/s/<id>#<key>`). The browser compresses and encrypts the document (AES-GCM, random key) and stores only the encrypted copy in Cloudflare KV for 90 days. The key stays after the `#`, which browsers never send to a server. If the store can't be reached, it falls back to a full-length link that holds the whole document after the `#`.
- **Drafts** are kept in this browser's local storage. Opening a shared link never overwrites your draft.

Pages: [editor](https://markdown.vivekbhange.tech/), [Markdown to HTML](https://markdown.vivekbhange.tech/markdown-to-html/), [Markdown to PDF](https://markdown.vivekbhange.tech/markdown-to-pdf/) and a [Markdown cheat sheet](https://markdown.vivekbhange.tech/markdown-cheat-sheet/).

## Security

Share links mean the text in the editor may have been written by someone else, so:

- Every render goes through **DOMPurify** (HTML, SVG and MathML profiles). Scripts, event handlers, `javascript:` links, `<style>`, `<iframe>`, forms and similar are removed.
- **Mermaid** runs with `securityLevel: 'strict'`, and theme settings are locked so `%%{init}%%` directives cannot restyle the page.
- **KaTeX** runs with `trust: false`, so `\href{javascript:…}` and similar do nothing.
- `public/_headers` sends a **Content-Security-Policy** that allows scripts only from this site and connections only to this site. Images may load from any `https:` site because people put remote images in Markdown.

## Run it locally

Requires Node 22.23.4 or newer (see `.nvmrc`).

```sh
npm install
npm run dev      # http://localhost:4350
npm test         # renderer, share-link codec
npm run build    # static site in dist/
```

## How it works

| File | Job |
|---|---|
| `src/lib/render.js` | markdown-it with footnotes, task lists, KaTeX and highlight.js. Marks each block's source line for scroll sync. Output is not safe on its own; the browser sanitises it. |
| `src/lib/share.js` | Share links: encrypt and decrypt short links, and the full-length fallback (deflate plus base64url in the fragment). |
| `worker/` | Cloudflare Worker for `/api/share` (stores and returns encrypted shares in the `SHARES` KV namespace) and `/s/<id>` (serves the editor). |
| `src/scripts/editor.js` | The editor: sanitising, Mermaid, drafts, scroll sync, file open and drop, exports and share links. |
| `src/styles/md.css` | Styles for rendered Markdown, also embedded into downloaded HTML files. |
| `src/data/site.js` | Text for each tool page. |

## Deploy

Static site. On Cloudflare Pages: build command `npm run build`, output folder `dist`, environment variable `NODE_VERSION=22.23.4`.

## Roadmap

- Syntax highlighting in the editor itself (CodeMirror), with a formatting toolbar
- Table editor and table generator
- Several documents, with a file list
- Export to Word (.docx)
- Offline install (PWA)

## Author

Built by [Vivek Bhange](https://vivekbhange.tech), Full-Stack AI Engineer.
See this project on my portfolio: https://vivekbhange.tech/projects/markdown-preview/
More free tools: https://vivekbhange.tech/tools/

## Licence

MIT. Built on markdown-it (MIT), KaTeX (MIT), highlight.js (BSD-3-Clause), Mermaid (MIT), DOMPurify (Apache-2.0 or MPL-2.0) and fflate (MIT).
