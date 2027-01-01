import { test } from 'node:test';
import assert from 'node:assert/strict';
import { render, titleOf, fileNameOf, stats } from '../src/lib/render.js';
import { encode, decode } from '../src/lib/share.js';

test('GitHub-style Markdown: tables, task lists, strikethrough, footnotes, links', () => {
  const html = render('| a | b |\n|---|---|\n| 1 | 2 |\n\n- [x] done\n- [ ] todo\n\n~~old~~ https://example.com\n\nNote[^1]\n\n[^1]: The footnote.');
  assert.match(html, /<table/);
  assert.match(html, /<input class="task-list-item-checkbox" checked=""[^>]*type="checkbox"/);
  assert.match(html, /<s>old<\/s>/);
  assert.match(html, /<a href="https:\/\/example.com"/);
  assert.match(html, /footnote/);
});

test('code is highlighted and escaped', () => {
  const html = render('```js\nconst a = "<b>";\n```');
  assert.match(html, /hljs-keyword/);
  assert.match(html, /&lt;b&gt;/);
  assert.match(render('```nosuchlang\n<x>\n```'), /&lt;x&gt;/);
});

test('maths renders with KaTeX, mermaid becomes a placeholder', () => {
  assert.match(render('Inline $a^2+b^2$ and\n\n$$\\int_0^1 x\\,dx$$'), /class="katex/);
  const m = render('```mermaid\ngraph TD; A-->B\n```');
  assert.match(m, /data-mermaid/);
  assert.match(m, /A--&gt;B/);
});

test('top-level blocks carry their source line for scroll sync', () => {
  assert.match(render('# T\n\npara'), /<h1 data-line="0">/);
  assert.match(render('# T\n\npara'), /<p data-line="2">/);
});

test('titles, file names and stats', () => {
  assert.equal(titleOf('intro\n\n## My *Great* Doc ##\n'), 'My Great Doc');
  assert.equal(fileNameOf('# Q3 Report: Sales & Growth'), 'q3-report-sales-growth');
  assert.equal(fileNameOf('no heading'), 'document');
  assert.equal(fileNameOf('# बैठक के नोट्स'), 'बैठक-के-नोट्स', 'Hindi keeps its vowel signs');
  assert.equal(fileNameOf('# Résumé für Zoë'), 'résumé-für-zoë');
  assert.equal(fileNameOf('# Привет мир'), 'привет-мир');
  assert.equal(fileNameOf('# a/b\\c:d*?"<>|e 👍'), 'a-b-c-d-e', 'no characters a file name cannot have');
  assert.equal(fileNameOf(`# ${'a'.repeat(51)}${'𝒜'.repeat(14)}`), `${'a'.repeat(51)}${'𝒜'.repeat(9)}`, 'the cut never splits a character');
  assert.deepEqual(stats('one two three'), { words: 3, chars: 13, minutes: 1 });
});

test('share links round-trip, including Unicode and long text', () => {
  const doc = '# हिंदी ✓ 日本語\n\n' + 'Lorem ipsum '.repeat(2000);
  const frag = encode(doc);
  assert.match(frag, /^[A-Za-z0-9_-]+$/);
  assert.ok(frag.length < doc.length / 10, 'repetitive text compresses well');
  assert.equal(decode('#md=' + frag), doc);
  assert.equal(decode('#other=1'), null);
  assert.equal(decode('#md=!!!'), null);
});
