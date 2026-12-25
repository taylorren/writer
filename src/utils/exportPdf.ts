import type { DocumentItem, Project } from '../types';

const DEF_REGEX = /^\s*\[\^([^\]\s]+)\]:\s*(.*)$/;
const HR_REGEX = /^\s*(?:\*\s*\*\s*\*|-{3,}|_{3,})\s*$/;
const HEADING_REGEX = /^(#{1,3})\s+(.*)$/;
const QUOTE_REGEX = /^>\s?(.*)$/;
const IMAGE_LINE_REGEX = /^\s*!\[([^\]]*)\]\(([^)\s]+)\)\s*$/;

interface FootnoteEntry {
  id: string;
  index: number;
  text: string;
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function resolveAssetUrl(rawUrl: string): string {
  const cleaned = rawUrl.replace(/#(?:reversed|逆位)$/i, '');
  if (/^https?:\/\//i.test(cleaned) || cleaned.startsWith('data:')) {
    return cleaned;
  }
  try {
    return new URL(cleaned, window.location.origin).href;
  } catch {
    return cleaned;
  }
}

function renderInlineHtml(
  text: string,
  fnMap: Map<string, FootnoteEntry>,
  includeNotes: boolean
): string {
  const tokenRegex =
    /(!\[[^\]]*\]\([^)\s]+\)|\[\[(?:note|注)\s*[:：][\s\S]*?\]\]|<!--[\s\S]*?-->|\[\^[^\]\s]+\]|\*\*[^*\n]+\*\*|\*[^*\n]+\*|`[^`\n]+`)/gi;

  return text
    .split(tokenRegex)
    .map((part) => {
      if (!part) return '';

      const imgMatch = part.match(/^!\[([^\]]*)\]\(([^)\s]+)\)$/);
      if (imgMatch) {
        const alt = imgMatch[1];
        const src = resolveAssetUrl(imgMatch[2]);
        const isReversed = /逆位/.test(alt) || /#(?:reversed|逆位)$/i.test(imgMatch[2]);
        return `<img src="${escapeHtml(src)}" alt="${escapeHtml(alt)}" class="inline-img${
          isReversed ? ' reversed' : ''
        }" />`;
      }

      if (/^\[\[(?:note|注)\s*[:：][\s\S]*?\]\]$/i.test(part) || /^<!--[\s\S]*?-->$/.test(part)) {
        if (!includeNotes) return '';
        return `<span class="inline-note">${escapeHtml(part)}</span>`;
      }

      const fnMatch = part.match(/^\[\^([^\]\s]+)\]$/);
      if (fnMatch) {
        const entry = fnMap.get(fnMatch[1]);
        const label = entry ? String(entry.index) : fnMatch[1];
        return `<sup class="fn-ref">[${escapeHtml(label)}]</sup>`;
      }

      if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
        return `<strong>${escapeHtml(part.slice(2, -2))}</strong>`;
      }

      if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
        return `<em>${escapeHtml(part.slice(1, -1))}</em>`;
      }

      if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
        return `<code>${escapeHtml(part.slice(1, -1))}</code>`;
      }

      return escapeHtml(part);
    })
    .join('');
}

function renderDocBodyHtml(content: string, includeNotes: boolean): string {
  const lines = (content || '').split('\n');
  const footnotes: FootnoteEntry[] = [];
  const fnMap = new Map<string, FootnoteEntry>();
  const bodyLines: string[] = [];

  for (const line of lines) {
    const defMatch = line.match(DEF_REGEX);
    if (defMatch) {
      const id = defMatch[1];
      const text = defMatch[2].trim();
      if (!fnMap.has(id)) {
        const entry: FootnoteEntry = { id, index: footnotes.length + 1, text };
        footnotes.push(entry);
        fnMap.set(id, entry);
      } else {
        fnMap.get(id)!.text = text;
      }
      continue;
    }
    bodyLines.push(line);
  }

  const blocks: string[] = [];
  for (const rawLine of bodyLines) {
    if (!rawLine.trim()) continue;

    if (HR_REGEX.test(rawLine)) {
      blocks.push(`<div class="scene-break">* * *</div>`);
      continue;
    }

    const imgLineMatch = rawLine.match(IMAGE_LINE_REGEX);
    if (imgLineMatch) {
      const alt = imgLineMatch[1];
      const src = resolveAssetUrl(imgLineMatch[2]);
      const isReversed = /逆位/.test(alt) || /#(?:reversed|逆位)$/i.test(imgLineMatch[2]);
      const caption = alt
        ? `<figcaption>${escapeHtml(alt)}${
            isReversed && !alt.includes('逆位') ? '（逆位）' : ''
          }</figcaption>`
        : '';
      blocks.push(
        `<figure><img src="${escapeHtml(src)}" alt="${escapeHtml(alt)}" class="${
          isReversed ? 'reversed' : ''
        }" />${caption}</figure>`
      );
      continue;
    }

    const hMatch = rawLine.match(HEADING_REGEX);
    if (hMatch) {
      const level = Math.min(4, hMatch[1].length + 2);
      blocks.push(`<h${level} class="md-h">${renderInlineHtml(hMatch[2], fnMap, includeNotes)}</h${level}>`);
      continue;
    }

    const qMatch = rawLine.match(QUOTE_REGEX);
    if (qMatch) {
      blocks.push(`<blockquote>${renderInlineHtml(qMatch[1], fnMap, includeNotes)}</blockquote>`);
      continue;
    }

    const rendered = renderInlineHtml(rawLine, fnMap, includeNotes);
    if (rendered.trim()) {
      blocks.push(`<p>${rendered}</p>`);
    }
  }

  if (footnotes.length > 0) {
    const items = footnotes
      .map(
        (fn) =>
          `<li><span class="fn-num">[${fn.index}]</span><span>${renderInlineHtml(
            fn.text,
            fnMap,
            includeNotes
          )}</span></li>`
      )
      .join('');
    blocks.push(`<section class="footnotes"><div class="fn-title">脚注</div><ol>${items}</ol></section>`);
  }

  return blocks.join('\n');
}

export function buildPrintHtml(
  project: Project,
  documents: DocumentItem[],
  includeNotes: boolean,
  isPartial: boolean
): string {
  const titleSuffix = isPartial ? ' - 选定章节' : '';
  const docTitle = `${project.title}${titleSuffix}`;

  const sections = documents
    .map((doc, idx) => {
      const isChapterOrSection = doc.kind === 'chapter' || doc.kind === 'section';
      const headingTag = isChapterOrSection ? 'h2' : 'h3';
      const headingText = doc.kind === 'note' ? `[笔记] ${doc.title}` : doc.title;
      const cls = isChapterOrSection && idx > 0 ? 'doc-section page-break-before' : 'doc-section';
      const bodyHtml = renderDocBodyHtml(doc.content, includeNotes);
      return `<section class="${cls}"><${headingTag}>${escapeHtml(headingText)}</${headingTag}>${bodyHtml}</section>`;
    })
    .join('\n');

  const metaParts: string[] = [];
  if (project.genre) metaParts.push(`<div class="meta-genre">${escapeHtml(project.genre)}</div>`);
  if (project.synopsis) metaParts.push(`<blockquote class="meta-synopsis">${escapeHtml(project.synopsis)}</blockquote>`);

  return `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(docTitle)}</title>
  <style>
    @page {
      size: A4;
      margin: 22mm 18mm 22mm 18mm;
    }
    * { box-sizing: border-box; }
    html, body {
      margin: 0;
      padding: 0;
      color: #1f1b16;
      background: #fff;
      font-family: "Songti SC", "Noto Serif SC", "Source Han Serif SC", "STSong", "Times New Roman", Georgia, serif;
      font-size: 11.5pt;
      line-height: 1.85;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .cover {
      margin-bottom: 18pt;
      padding-bottom: 12pt;
      border-bottom: 1px solid #d6d0c4;
    }
    h1 {
      font-size: 22pt;
      font-weight: 700;
      margin: 0 0 6pt 0;
      letter-spacing: 0.02em;
    }
    .meta-genre {
      font-size: 10pt;
      color: #6b6358;
      font-style: italic;
      margin-bottom: 8pt;
    }
    .meta-synopsis {
      margin: 6pt 0 0 0;
      padding: 4pt 10pt;
      border-left: 2px solid #c5bcae;
      color: #554e45;
      font-size: 10.5pt;
    }
    .doc-section {
      margin-top: 16pt;
    }
    .page-break-before {
      break-before: page;
      page-break-before: always;
    }
    h2 {
      font-size: 15.5pt;
      font-weight: 700;
      margin: 0 0 12pt 0;
      break-after: avoid;
      page-break-after: avoid;
    }
    h3 {
      font-size: 13pt;
      font-weight: 600;
      margin: 14pt 0 8pt 0;
      break-after: avoid;
      page-break-after: avoid;
    }
    .md-h {
      margin: 12pt 0 6pt 0;
      break-after: avoid;
      page-break-after: avoid;
    }
    p {
      margin: 0 0 8pt 0;
      text-align: justify;
      orphans: 2;
      widows: 2;
    }
    blockquote {
      margin: 8pt 0 10pt 0;
      padding: 2pt 12pt;
      border-left: 2.5px solid #c5bcae;
      color: #4f483f;
    }
    .scene-break {
      text-align: center;
      letter-spacing: 0.5em;
      color: #7c7469;
      margin: 12pt 0;
    }
    figure {
      margin: 12pt auto;
      text-align: center;
      break-inside: avoid;
      page-break-inside: avoid;
    }
    figure img {
      max-width: 75%;
      max-height: 280pt;
      border-radius: 6pt;
      border: 1px solid #e0dad0;
    }
    figure figcaption {
      margin-top: 4pt;
      font-size: 9pt;
      color: #6b6358;
    }
    .inline-img {
      max-height: 160pt;
      max-width: 100%;
      vertical-align: middle;
      border-radius: 4pt;
      border: 1px solid #e0dad0;
    }
    .reversed {
      transform: rotate(180deg);
    }
    code {
      font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
      font-size: 0.9em;
      background: #f4f1ea;
      padding: 1pt 3pt;
      border-radius: 3pt;
    }
    .inline-note {
      font-size: 0.85em;
      background: #fef3c7;
      color: #92400e;
      padding: 0 3pt;
      border-radius: 3pt;
    }
    .fn-ref {
      font-size: 0.72em;
      color: #0369a1;
      margin-left: 1pt;
    }
    .footnotes {
      margin-top: 16pt;
      padding-top: 8pt;
      border-top: 0.75pt solid #d6d0c4;
      font-size: 9.5pt;
      color: #4f483f;
    }
    .fn-title {
      font-size: 9pt;
      font-weight: 600;
      color: #6b6358;
      margin-bottom: 4pt;
    }
    .footnotes ol {
      list-style: none;
      margin: 0;
      padding: 0;
    }
    .footnotes li {
      display: flex;
      gap: 6pt;
      margin-bottom: 3pt;
    }
    .fn-num {
      font-weight: 600;
      color: #0369a1;
      flex-shrink: 0;
    }
  </style>
</head>
<body>
  <header class="cover">
    <h1>${escapeHtml(project.title)}</h1>
    ${metaParts.join('\n')}
  </header>
  ${sections}
</body>
</html>`;
}

export async function printDocumentsToPdf(
  project: Project,
  documents: DocumentItem[],
  includeNotes: boolean,
  isPartial: boolean
): Promise<void> {
  const html = buildPrintHtml(project, documents, includeNotes, isPartial);
  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  iframe.style.visibility = 'hidden';
  document.body.appendChild(iframe);

  const win = iframe.contentWindow;
  const doc = win?.document;
  if (!win || !doc) {
    iframe.remove();
    throw new Error('Unable to initialize print frame.');
  }

  await new Promise<void>((resolve) => {
    iframe.onload = () => resolve();
    doc.open();
    doc.write(html);
    doc.close();
  });

  // Wait briefly for embedded images to load before opening the print dialog
  const imgs = Array.from(doc.images);
  if (imgs.length > 0) {
    await Promise.race([
      Promise.all(
        imgs.map((img) =>
          img.complete
            ? Promise.resolve()
            : new Promise<void>((res) => {
                img.onload = () => res();
                img.onerror = () => res();
              })
        )
      ),
      new Promise<void>((res) => window.setTimeout(res, 2500)),
    ]);
  }

  const cleanup = () => {
    window.setTimeout(() => iframe.remove(), 500);
  };
  win.addEventListener('afterprint', cleanup, { once: true });
  win.focus();
  win.print();
  // Fallback cleanup if afterprint doesn't fire in some browsers
  window.setTimeout(() => {
    if (iframe.parentNode) iframe.remove();
  }, 60000);
}
