// Colours Markdown source for the editor's under-layer: one <div class="ln"> per source line.
// It only adds colour, bold and italic, never changes the text, so it lines up with the textarea above it.
// Text is escaped before any markup is added, so nothing typed can become HTML.

const esc = (s) => s.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);
const span = (cls, s) => `<span class="${cls}">${s}</span>`;

function inline(raw) {
  // Code spans first, so nothing inside them is treated as emphasis or links.
  let html = '';
  let last = 0;
  for (const m of raw.matchAll(/(`+)(?:[^`]|[^`].*?[^`])\1(?!`)/g)) {
    html += rest(raw.slice(last, m.index)) + span('t-c', esc(m[0]));
    last = m.index + m[0].length;
  }
  return html + rest(raw.slice(last));
}

function rest(raw) {
  let s = esc(raw);
  s = s.replace(/!?\[[^\]\n]*\]\([^)\n]*\)/g, (m) => span('t-a', m));
  s = s.replace(/(?<![\w*])(\*\*|__)(?=\S)(.+?)(?<=\S)\1(?![\w*])/g, (m) => span('t-b', m));
  s = s.replace(/(?<![\w*])([*_])(?=[^\s*_])([^*_<>]+?)(?<=[^\s*_])\1(?![\w*])/g, (m) => span('t-i', m));
  s = s.replace(/(?<=^|\s)(https?:\/\/[^\s<]+)/g, (m) => span('t-a', m));
  return s;
}

export function highlight(text) {
  const lines = text.split('\n');
  let fence = null;
  let out = '';
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    let body;
    const f = line.match(/^\s{0,3}(`{3,}|~{3,})/);
    if (fence) {
      body = span(f && f[1][0] === fence[0] && f[1].length >= fence.length ? 't-fence' : 't-pre', esc(line));
      if (f && f[1][0] === fence[0] && f[1].length >= fence.length && !line.slice(f[0].length).trim()) fence = null;
    } else if (f) {
      fence = f[1];
      body = span('t-fence', esc(line));
    } else if (/^\s{0,3}#{1,6}(\s|$)/.test(line)) {
      body = span('t-h', esc(line));
    } else if (/^\s{0,3}([-*_])(\s*\1){2,}\s*$/.test(line)) {
      body = span('t-hr', esc(line));
    } else if (/^\s{0,3}>/.test(line)) {
      body = span('t-q', inline(line));
    } else {
      const m = line.match(/^(\s*)([*+-]|\d{1,9}[.)])(\s+(\[[ xX]\]\s)?)/);
      if (m) body = esc(m[1]) + span('t-li', esc(m[2] + m[3])) + inline(line.slice(m[0].length));
      else body = inline(line);
      if (/^\s*\|/.test(line)) body = body.replace(/\|/g, '<span class="t-pipe">|</span>');
    }
    // An empty line still needs its height; a space keeps it without changing the text.
    out += `<div class="ln" data-n="${i + 1}">${body || ' '}</div>`;
  }
  return out;
}

// Very long documents skip the colouring and keep only line numbers, so typing stays instant.
export function plain(text) {
  return text.split('\n').map((l, i) => `<div class="ln" data-n="${i + 1}">${esc(l) || ' '}</div>`).join('');
}
