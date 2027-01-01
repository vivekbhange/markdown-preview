// Markdown to HTML. Runs the same in the browser and in Node (tests). The output is NOT safe yet:
// the browser passes it through DOMPurify (src/scripts/editor.js) before it touches the page.
import MarkdownIt from 'markdown-it';
import footnote from 'markdown-it-footnote';
import taskLists from 'markdown-it-task-lists';
import katexPlugin from '@vscode/markdown-it-katex';
import hljs from 'highlight.js/lib/core';
import { LANGUAGES } from './languages.js';

for (const [name, lang, aliases] of LANGUAGES) {
  hljs.registerLanguage(name, lang);
  if (aliases) hljs.registerAliases(aliases, { languageName: name });
}

const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

export function createRenderer() {
  const md = new MarkdownIt({
    html: true, // raw HTML is allowed in Markdown, then sanitised
    linkify: true,
    typographer: true,
    highlight(code, lang) {
      const l = (lang || '').trim().toLowerCase();
      if (l && hljs.getLanguage(l)) {
        try { return hljs.highlight(code, { language: l, ignoreIllegals: true }).value; } catch {}
      }
      return esc(code);
    },
  });
  md.use(footnote).use(taskLists, { label: true, labelAfter: true });
  md.use(katexPlugin.default ?? katexPlugin, { throwOnError: false, trust: false, strict: 'ignore', output: 'htmlAndMathml' });

  // ```mermaid blocks become placeholders the browser turns into diagrams.
  const fence = md.renderer.rules.fence;
  md.renderer.rules.fence = (tokens, idx, options, env, self) => {
    const t = tokens[idx];
    if (t.info.trim().toLowerCase() === 'mermaid') return `<pre class="mermaid-src" data-mermaid>${esc(t.content)}</pre>\n`;
    return fence(tokens, idx, options, env, self);
  };
  // Mark the line each top-level block starts on, for scroll sync between editor and preview.
  for (const rule of ['paragraph_open', 'heading_open', 'table_open', 'blockquote_open', 'bullet_list_open', 'ordered_list_open', 'hr']) {
    const prev = md.renderer.rules[rule];
    md.renderer.rules[rule] = (tokens, idx, options, env, self) => {
      if (tokens[idx].map && tokens[idx].level === 0) tokens[idx].attrSet('data-line', String(tokens[idx].map[0]));
      return prev ? prev(tokens, idx, options, env, self) : self.renderToken(tokens, idx, options);
    };
  }
  return md;
}

let shared;
export function render(markdown) {
  shared ??= createRenderer();
  return shared.render(String(markdown ?? ''));
}

/** The first heading, for document titles and file names. */
export function titleOf(markdown, fallback = 'Untitled') {
  const m = String(markdown).match(/^\s{0,3}#{1,6}\s+(.+?)\s*#*\s*$/m);
  return m ? m[1].replace(/[*_`[\]]/g, '').trim().slice(0, 80) : fallback;
}

export function fileNameOf(markdown) {
  const name = titleOf(markdown, 'document').toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, '-').replace(/^-|-$/g, '');
  return Array.from(name).slice(0, 60).join('') || 'document';
}

export function stats(markdown) {
  const text = String(markdown);
  const words = (text.match(/[\p{L}\p{N}][\p{L}\p{N}'’-]*/gu) || []).length;
  return { words, chars: text.length, minutes: Math.max(1, Math.round(words / 230)) };
}
