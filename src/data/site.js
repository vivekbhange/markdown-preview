// Site facts and the text for each page. The editor is the same on every tool page;
// `focus` decides which action is shown first and what the intro talks about.

export const SITE = {
  name: 'Markdown Preview',
  origin: 'https://markdown.vivekbhange.tech',
  repo: 'https://github.com/vivekbhange/markdown-preview',
  author: 'Vivek Bhange',
  authorUrl: 'https://vivekbhange.tech',
  hub: 'https://vivekbhange.tech/tools/markdown/',
  pdfTools: 'https://pdf.vivekbhange.tech',
  updated: '2026-12-01',
};

const PRIVATE = {
  q: 'Is my document uploaded or saved anywhere?',
  a: 'No. The editor runs in your browser. Your text is turned into a preview on your device and is never sent to a server. A draft is kept in this browser only, so it is still there if you close the tab. Only when you make a share link is a copy stored, and it is encrypted in your browser first, so the server cannot read it.',
};
const FEATURES = {
  q: 'Which Markdown features are supported?',
  a: 'Everything in GitHub Flavored Markdown: headings, lists, tables, task lists, strikethrough, links and images, plus footnotes, code highlighting for over 20 languages, maths with KaTeX ($...$ and $$...$$) and Mermaid diagrams in ```mermaid code blocks.',
};
const SHARE = {
  q: 'How do share links work, and who can read them?',
  a: 'Share link makes a short link. Your browser compresses the document and encrypts it with a new random key, and only the encrypted copy is stored. The key is in the link after the # sign, which browsers never send to a server, so only people with the full link can read the document. Links work for 90 days. If a short link cannot be made, you get a longer link that holds the whole document instead.',
};

export const TOOL_PAGES = [
  {
    slug: '', focus: 'edit',
    title: 'Markdown Preview Online: Free Live Editor',
    description: 'Write Markdown and see it rendered as you type: tables, task lists, code, maths and Mermaid diagrams. Export to HTML or PDF. Free and private.',
    h1: 'Markdown editor with live preview',
    sub: 'Type on the left, see it rendered on the right. Export to HTML or PDF, or share a link.',
    lede: 'Write or paste Markdown on the left and see it rendered on the right as you type. Export to HTML or PDF, or share it as a short link. Your writing stays in your browser unless you share it.',
    steps: ['Type or paste Markdown, or open a .md file from your device.', 'Watch the preview update as you type. Tables, code, maths and diagrams all render.', 'Download it as Markdown, HTML or PDF, or copy a share link.'],
    faq: [PRIVATE, FEATURES, SHARE, { q: 'Is it free?', a: 'Yes. No sign-up, no ads and no limits. It is open source under the MIT licence.' }],
  },
  {
    slug: 'markdown-to-html', focus: 'html', name: 'Markdown to HTML',
    title: 'Markdown to HTML Converter: Free, Private',
    description: 'Convert Markdown to clean HTML in your browser. Copy the HTML or download a styled page. Tables, code, maths and diagrams. Free; nothing is uploaded.',
    h1: 'Convert Markdown to HTML',
    sub: 'Paste Markdown, then copy clean HTML or download a styled page.',
    lede: 'Paste Markdown and get clean HTML. Copy just the HTML for your site or CMS, or download a complete, styled page that opens in any browser.',
    steps: ['Paste your Markdown or open a .md file.', 'Check the preview.', 'Select Copy HTML for the markup only, or Download HTML for a complete styled page.'],
    faq: [
      { q: 'What is the difference between Copy HTML and Download HTML?', a: 'Copy HTML gives you just the converted markup, ready to paste into a website, CMS or email template. Download HTML saves a complete page with styling built in, which looks the same as the preview when opened in any browser.' },
      { q: 'Is the HTML safe to paste into my site?', a: 'The HTML is cleaned with DOMPurify, which removes scripts, event handlers and other dangerous code that could hide in raw HTML inside Markdown.' },
      PRIVATE, FEATURES,
    ],
  },
  {
    slug: 'markdown-to-pdf', focus: 'pdf', name: 'Markdown to PDF',
    title: 'Free Markdown to PDF Converter, No Upload',
    description: 'Turn Markdown into a clean, printable PDF in your browser, with tables, code, maths and diagrams. Free, no sign-up, and nothing is uploaded.',
    h1: 'Convert Markdown to PDF',
    sub: 'Turn Markdown into a clean PDF with selectable text and working links.',
    lede: 'Turn a Markdown document into a clean PDF with tidy headings, tables and code blocks. Your browser makes the PDF, so the document is never uploaded.',
    steps: ['Paste your Markdown or open a .md file.', 'Select Save as PDF.', 'In the print window, choose "Save as PDF" as the destination and save.'],
    faq: [
      { q: 'Why does a print window open?', a: 'Your browser has a built-in, high-quality PDF maker in its print window. Using it keeps text selectable and links clickable, and means nothing has to be uploaded. Choose "Save as PDF" (or "Microsoft Print to PDF") as the printer.' },
      { q: 'Can I remove the date and address from the top of the pages?', a: 'Yes. In the print window, open "More settings" and untick "Headers and footers".' },
      { q: 'Need to merge, compress or protect the PDF afterwards?', a: 'Use the free Private PDF tools at pdf.vivekbhange.tech, which also run entirely in your browser.' },
      PRIVATE,
    ],
  },
];
