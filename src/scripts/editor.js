// The live editor. Everything happens in this tab: Markdown is rendered with markdown-it, cleaned with
// DOMPurify (share links mean the text may come from someone else), and shown. The only network requests are
// for short share links, which send and fetch encrypted bytes the server cannot read (see lib/share.js).
import DOMPurify from 'dompurify';
import 'katex/dist/katex.min.css';
import mdCss from '../styles/md.css?raw';
import { render, titleOf, fileNameOf, stats } from '../lib/render.js';
import { encode, decode, LONG_LINK, SHORT_PATH, SHARE_DAYS, createShortLink, openShortLink } from '../lib/share.js';
import { highlight, plain } from '../lib/highlight.js';
import SAMPLE from '../data/sample.md?raw';

const root = document.querySelector('[data-editor]');
if (root) init(root);

// Links in the preview open in a new tab and never leak the page address.
DOMPurify.addHook('afterSanitizeAttributes', (node) => {
  if (node.tagName === 'A' && node.getAttribute('href')) {
    node.setAttribute('target', '_blank');
    node.setAttribute('rel', 'noopener noreferrer');
  }
});

const clean = (html) => DOMPurify.sanitize(html, {
  USE_PROFILES: { html: true, svg: true, mathMl: true },
  ADD_ATTR: ['data-line', 'data-mermaid', 'target'],
  FORBID_TAGS: ['style', 'form', 'button', 'textarea', 'select', 'iframe', 'object', 'embed', 'link', 'meta', 'base'],
  FORBID_ATTR: ['formaction', 'srcset'],
});

function init(root) {
  const $ = (s) => root.querySelector(s);
  const src = $('#src');
  const out = $('#out');
  const panes = $('.panes');
  const statsEl = $('[data-stats]');
  const savedEl = $('[data-saved]');
  const banner = $('[data-banner]');
  const announcer = $('[data-announce]');
  const KEY = 'md-preview:draft';
  let autosave = true;

  const store = {
    get: () => { try { return localStorage.getItem(KEY); } catch { return null; } },
    set: (v) => { try { localStorage.setItem(KEY, v); return true; } catch { return false; } },
  };
  const announce = (msg) => { announcer.textContent = ''; setTimeout(() => { announcer.textContent = msg; }, 100); };
  const flash = (btn, text) => { const old = btn.textContent; btn.textContent = text; setTimeout(() => { btn.textContent = old; }, 1600); announce(text); };

  // ---- starting text: a share link, else the saved draft, else the example ----
  const short = location.pathname.match(SHORT_PATH);
  const shared = !short && location.hash.includes('md=') ? decode(location.hash) : null;
  if (short) {
    // Short link: fetch the encrypted copy and open it with the key from after the #.
    const key = location.hash.slice(1);
    src.value = '';
    autosave = false;
    banner.hidden = false;
    banner.textContent = 'Opening the shared document…';
    history.replaceState(null, '', '/'); // keep the key out of the address bar and history
    openShortLink(short[1], key).then((text) => {
      src.value = text;
      update();
      banner.textContent = 'You opened a shared document. Edits here are not saved to your draft; use Download .md to keep a copy.';
    }).catch((e) => {
      banner.textContent = e.message === 'expired'
        ? `This shared link has expired or does not exist. Shared links last ${SHARE_DAYS} days.`
        : 'This shared document could not be opened. The link may be incomplete: check that it was copied in full, including the part after #.';
    });
  } else if (shared !== null) {
    src.value = shared;
    autosave = false;
    banner.hidden = false;
    banner.textContent = 'You opened a shared document. Edits here are not saved to your draft; use Download .md to keep a copy.';
    history.replaceState(null, '', location.pathname); // keep the long link out of the address bar after loading
  } else {
    src.value = store.get() ?? SAMPLE;
  }

  // ---- rendering ----
  let mermaidMod;
  const diagramCache = new Map();
  let seq = 0;
  async function drawDiagrams() {
    const blocks = out.querySelectorAll('[data-mermaid]');
    if (!blocks.length) return;
    mermaidMod ??= import('mermaid').then((m) => {
      const dark = window.__theme?.isDark?.() ?? matchMedia('(prefers-color-scheme: dark)').matches;
      m.default.initialize({
        startOnLoad: false, securityLevel: 'strict', theme: dark ? 'dark' : 'default', flowchart: { htmlLabels: false },
        // A shared document must not be able to restyle the page through %%{init}%% directives.
        secure: ['secure', 'securityLevel', 'startOnLoad', 'maxTextSize', 'maxEdges', 'theme', 'themeCSS', 'themeVariables', 'fontFamily', 'altFontFamily', 'htmlLabels', 'flowchart'],
      });
      return m.default;
    });
    const mermaid = await mermaidMod;
    for (const pre of blocks) {
      const code = pre.textContent;
      let svg = diagramCache.get(code);
      if (svg === undefined) {
        try {
          ({ svg } = await mermaid.render(`mmd-${++seq}`, code));
          svg = DOMPurify.sanitize(svg, { USE_PROFILES: { svg: true, svgFilters: true }, ADD_TAGS: ['foreignObject'] });
        } catch (e) {
          svg = null;
          document.getElementById(`dmmd-${seq}`)?.remove(); // mermaid leaves an error node behind
        }
        diagramCache.set(code, svg);
      }
      if (!pre.isConnected) continue;
      const fig = document.createElement('figure');
      fig.className = 'diagram';
      if (svg) fig.innerHTML = svg;
      else { fig.classList.add('diagram-error'); fig.textContent = 'This diagram has a syntax error. Check the Mermaid code.'; }
      pre.replaceWith(fig);
    }
  }

  // ---- source layer: line numbers, colours and the current line, drawn under the textarea ----
  const hl = $('[data-hl]');
  const code = src.parentElement;
  let curLine = -1;
  function drawSource() {
    hl.innerHTML = src.value.length > 200_000 ? plain(src.value) : highlight(src.value);
    curLine = -1;
    markCurrent();
    hl.style.transform = `translateY(${-src.scrollTop}px)`;
  }
  function markCurrent() {
    const n = src.value.slice(0, src.selectionStart).split('\n').length - 1;
    if (n === curLine) return;
    hl.children[curLine]?.classList.remove('cur');
    hl.children[n]?.classList.add('cur');
    curLine = n;
  }
  document.addEventListener('selectionchange', () => { if (document.activeElement === src) markCurrent(); });
  src.addEventListener('blur', () => { hl.children[curLine]?.classList.remove('cur'); curLine = -1; });
  // The layer must be exactly as wide as the textarea's text area, which a scrollbar narrows.
  const fitLayer = () => code.style.setProperty('--sbw', `${src.offsetWidth - src.clientWidth}px`);
  new ResizeObserver(fitLayer).observe(src);
  // The editor fills the screen below the sticky site header.
  const head = document.querySelector('.site-head');
  if (head) new ResizeObserver(() => document.documentElement.style.setProperty('--head-h', `${head.offsetHeight}px`)).observe(head);

  let frame = 0;
  let saveTimer;
  function update() {
    drawSource(); // at once: the textarea's own text is transparent, so this layer is what the writer sees
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => {
      out.innerHTML = clean(render(src.value));
      drawDiagrams();
      const s = stats(src.value);
      statsEl.textContent = `${s.words.toLocaleString()} words · ${s.minutes} min read`;
    });
    if (!autosave) return;
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => { savedEl.textContent = store.set(src.value) ? 'Draft saved on this device' : ''; }, 400);
  }
  src.addEventListener('input', update);
  update();
  // Redraw diagrams in the new colours when the theme switch (or the system) changes.
  document.addEventListener('themechange', () => { mermaidMod = null; diagramCache.clear(); update(); });

  // ---- scroll sync: keep the preview on the part of the text being read (can be switched off) ----
  const SYNC_KEY = 'md-preview:sync';
  const syncBox = $('[data-sync]');
  try { if (localStorage.getItem(SYNC_KEY) === 'off') syncBox.checked = false; } catch {}
  syncBox.addEventListener('change', () => { try { localStorage.setItem(SYNC_KEY, syncBox.checked ? 'on' : 'off'); } catch {} });
  src.addEventListener('scroll', () => {
    hl.style.transform = `translateY(${-src.scrollTop}px)`;
    fitLayer();
    if (!syncBox.checked || panes.dataset.viewMode !== 'split') return;
    // First source line visible at the top, measured on the drawn lines so wrapped lines count correctly.
    let line = 0;
    for (const el of hl.children) { if (el.offsetTop + el.offsetHeight > src.scrollTop + 8) break; line++; }
    let target = null;
    for (const el of out.querySelectorAll('[data-line]')) { if (+el.dataset.line <= line) target = el; else break; }
    const pane = out.parentElement;
    if (src.scrollTop + src.clientHeight >= src.scrollHeight - 4) pane.scrollTop = pane.scrollHeight;
    else pane.scrollTop = target ? target.offsetTop - pane.offsetTop - 8 : 0;
  }, { passive: true });

  // ---- layout ----
  const setView = (v) => {
    panes.dataset.viewMode = v;
    root.querySelectorAll('[data-view]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.view === v)));
  };
  root.querySelectorAll('[data-view]').forEach((b) => b.addEventListener('click', () => setView(b.dataset.view)));
  if (matchMedia('(max-width: 760px)').matches) setView('write');

  // ---- resizable split: drag the gutter, or focus it and use the arrow keys ----
  const gutter = $('[data-gutter]');
  const SPLIT_KEY = 'md-preview:split';
  const setSplit = (pct, save) => {
    pct = Math.round(Math.min(80, Math.max(20, pct)) * 10) / 10;
    panes.style.setProperty('--split', `${pct}%`);
    gutter.setAttribute('aria-valuenow', String(Math.round(pct)));
    if (save) { try { localStorage.setItem(SPLIT_KEY, String(pct)); } catch {} }
  };
  { let saved = null; try { saved = parseFloat(localStorage.getItem(SPLIT_KEY)); } catch {} if (saved) setSplit(saved, false); }
  const pctAt = (x) => { const r = panes.getBoundingClientRect(); return ((x - r.left) / r.width) * 100; };
  gutter.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    e.preventDefault();
    gutter.setPointerCapture(e.pointerId);
    gutter.classList.add('dragging');
    panes.classList.add('resizing');
  });
  gutter.addEventListener('pointermove', (e) => { if (gutter.hasPointerCapture(e.pointerId)) setSplit(pctAt(e.clientX), false); });
  const endDrag = (e) => {
    if (!gutter.classList.contains('dragging')) return;
    gutter.classList.remove('dragging');
    panes.classList.remove('resizing');
    setSplit(pctAt(e.clientX), true);
  };
  gutter.addEventListener('pointerup', endDrag);
  gutter.addEventListener('pointercancel', endDrag);
  gutter.addEventListener('dblclick', () => setSplit(50, true));
  gutter.addEventListener('keydown', (e) => {
    const now = parseFloat(panes.style.getPropertyValue('--split')) || 50;
    const step = e.shiftKey ? 10 : 2;
    const next = { ArrowLeft: now - step, ArrowRight: now + step, Home: 20, End: 80, Enter: 50 }[e.key];
    if (next === undefined) return;
    e.preventDefault();
    setSplit(next, true);
  });

  // ---- preview style: font, size, spacing, width, alignment ----
  // Each control sets a CSS variable on the preview, so the same look goes into Save as PDF and Download HTML.
  // Values are only ever taken from the <option> lists, never from storage as-is.
  const STYLE_KEY = 'md-preview:style';
  const styleBar = $('#stylebar');
  const styleToggle = $('[data-style-toggle]');
  const styleControls = [...styleBar.querySelectorAll('[data-style]')];
  const STYLE_VARS = { font: '--md-font', size: '--md-size', lh: '--md-lh', width: '--md-width', align: '--md-align' };
  const styleDefaults = Object.fromEntries(styleControls.map((s) => [s.dataset.style, s.options[s.selectedIndex].value]));
  const allowed = (sel, v) => [...sel.options].some((o) => o.value === v);
  const applyStyle = (save) => {
    const chosen = {};
    for (const sel of styleControls) {
      const k = sel.dataset.style;
      chosen[k] = sel.value;
      if (sel.value === styleDefaults[k]) out.style.removeProperty(STYLE_VARS[k]);
      else out.style.setProperty(STYLE_VARS[k], sel.value);
    }
    if (save) { try { localStorage.setItem(STYLE_KEY, JSON.stringify(chosen)); } catch {} }
  };
  {
    let saved = {};
    try { saved = JSON.parse(localStorage.getItem(STYLE_KEY)) || {}; } catch {}
    for (const sel of styleControls) {
      const v = saved[sel.dataset.style];
      if (typeof v === 'string' && allowed(sel, v)) sel.value = v;
    }
    applyStyle(false);
  }
  styleBar.addEventListener('change', () => applyStyle(true));
  styleBar.querySelector('[data-style-reset]').addEventListener('click', () => {
    for (const sel of styleControls) sel.value = styleDefaults[sel.dataset.style];
    applyStyle(true);
    announce('Preview style reset.');
  });
  styleToggle.addEventListener('click', () => {
    const open = styleBar.hidden;
    styleBar.hidden = !open;
    styleToggle.setAttribute('aria-expanded', String(open));
    if (open) styleControls[0].focus();
  });

  // ---- files ----
  const save = (blob, name) => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  };
  async function openFile(file) {
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) { announce('That file is over 5 MB, which is too big for the editor.'); return; }
    src.value = await file.text();
    update();
    announce(`Opened ${file.name}.`);
  }
  $('#open-file').addEventListener('change', (e) => { openFile(e.target.files[0]); e.target.value = ''; });
  document.addEventListener('dragover', (e) => { if ([...(e.dataTransfer?.types || [])].includes('Files')) e.preventDefault(); });
  document.addEventListener('drop', (e) => {
    const f = e.dataTransfer?.files?.[0];
    if (!f) return;
    e.preventDefault();
    openFile(f);
  });

  function standalone() {
    const title = titleOf(src.value, 'Document');
    const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
    const hasMath = out.querySelector('.katex');
    return `<!doctype html>
<html lang="en" data-theme="light">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light">
<title>${esc(title)}</title>
${hasMath ? '<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/katex@0.19.1/dist/katex.min.css">\n' : ''}<style>
body { margin: 0; padding: 40px 20px; background: #fff; color: #1f2328; font: 16px/1.65 Calibri, Carlito, "Segoe UI", sans-serif; }
${mdCss}
</style>
</head>
<body>
<article class="md"${out.getAttribute('style') ? ` style="${esc(out.getAttribute('style'))}"` : ''}>
${out.innerHTML}
</article>
</body>
</html>
`;
  }

  root.addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-act]');
    if (!btn) return;
    const act = btn.dataset.act;
    if (act === 'download-md') save(new Blob([src.value], { type: 'text/markdown;charset=utf-8' }), `${fileNameOf(src.value)}.md`);
    if (act === 'download-html') save(new Blob([standalone()], { type: 'text/html;charset=utf-8' }), `${fileNameOf(src.value)}.html`);
    if (act === 'copy-html') {
      try { await navigator.clipboard.writeText(out.innerHTML.trim()); flash(btn, 'HTML copied'); } catch { flash(btn, 'Copy failed'); }
    }
    if (act === 'print') {
      const prev = document.title;
      document.title = titleOf(src.value, 'Document'); // browsers use the title as the PDF file name
      window.print();
      document.title = prev;
    }
    if (act === 'share') {
      // Short encrypted link first; if the store can't be reached, fall back to a full-length link.
      const label = btn.textContent;
      btn.textContent = 'Creating link…';
      btn.disabled = true;
      let long = false;
      const link = createShortLink(src.value).catch(() => { long = true; return `${location.origin}/#md=${encode(src.value)}`; });
      try {
        // ClipboardItem with a promise keeps the click's permission while the link is made (Safari needs this).
        if (window.ClipboardItem) {
          try { await navigator.clipboard.write([new ClipboardItem({ 'text/plain': link.then((u) => new Blob([u], { type: 'text/plain' })) })]); }
          catch { await navigator.clipboard.writeText(await link); }
        } else await navigator.clipboard.writeText(await link);
        const url = await link;
        btn.disabled = false;
        btn.textContent = label;
        flash(btn, 'Link copied');
        banner.hidden = false;
        banner.textContent = long
          ? (url.length > LONG_LINK
            ? `A short link could not be made, so a full-length link was copied (${url.length.toLocaleString()} characters). Some chat apps cut long links short; for long documents, send the .md file instead.`
            : 'A short link could not be made, so a full-length link was copied. It holds the whole document and is not stored anywhere.')
          : `Link copied: ${url.split('#')[0]}#… It works for ${SHARE_DAYS} days. Anyone with the full link can read the document; the server stores only an encrypted copy it cannot read.`;
      } catch {
        btn.disabled = false;
        btn.textContent = label;
        flash(btn, 'Copy failed');
      }
    }
    if (act === 'sample') {
      if (src.value.trim() && src.value !== SAMPLE) {
        // Keep the current text one undo away instead of asking for confirmation.
        src.focus();
        src.select();
        document.execCommand?.('insertText', false, SAMPLE) || (src.value = SAMPLE);
      } else src.value = SAMPLE;
      update();
      announce('Example loaded. Press Ctrl+Z in the editor to get your text back.');
    }
  });
}
