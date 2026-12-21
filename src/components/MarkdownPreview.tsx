import React from 'react';
import type { ThemeTokens } from '../theme';

interface Props {
  content: string;
  theme: ThemeTokens;
  fontSizeClass: string;
  cjkIndent: boolean;
  showParaNums: boolean;
  showNotes?: boolean;
}

interface FootnoteEntry {
  id: string;
  index: number;
  text: string;
}

const DEF_REGEX = /^\s*\[\^([^\]\s]+)\]:\s*(.*)$/;
const HR_REGEX = /^\s*(?:\*\s*\*\s*\*|-{3,}|_{3,})\s*$/;
const HEADING_REGEX = /^(#{1,3})\s+(.*)$/;
const QUOTE_REGEX = /^>\s?(.*)$/;
const IMAGE_LINE_REGEX = /^\s*!\[([^\]]*)\]\(([^)\s]+)\)\s*$/;

function renderInline(
  text: string,
  fnMap: Map<string, FootnoteEntry>,
  theme: ThemeTokens,
  showNotes: boolean,
  keyPrefix: string
): React.ReactNode[] {
  const tokenRegex =
    /(!\[[^\]]*\]\([^)\s]+\)|\[\[(?:note|注)\s*[:：][\s\S]*?\]\]|<!--[\s\S]*?-->|\[\^[^\]\s]+\]|\*\*[^*\n]+\*\*|\*[^*\n]+\*|`[^`\n]+`)/gi;

  const parts = text.split(tokenRegex);
  const nodes: React.ReactNode[] = [];

  parts.forEach((part, idx) => {
    if (!part) return;
    const key = `${keyPrefix}-${idx}`;

    // Inline image: ![alt](url)
    const imgMatch = part.match(/^!\[([^\]]*)\]\(([^)\s]+)\)$/);
    if (imgMatch) {
      const alt = imgMatch[1];
      const src = imgMatch[2].replace(/#(?:reversed|逆位)$/i, '');
      const isReversed = /逆位/.test(alt) || /#(?:reversed|逆位)$/i.test(imgMatch[2]);
      nodes.push(
        <img
          key={key}
          src={src}
          alt={alt}
          loading="lazy"
          className={`inline-block align-middle max-h-64 max-w-full rounded-lg border my-1 ${
            isReversed ? 'rotate-180' : ''
          } ${theme.border}`}
        />
      );
      return;
    }

    // Editorial note: [[note: ...]] / [[注: ...]] / <!-- ... -->
    if (/^\[\[(?:note|注)\s*[:：][\s\S]*?\]\]$/i.test(part) || /^<!--[\s\S]*?-->$/.test(part)) {
      if (showNotes) {
        nodes.push(
          <span
            key={key}
            className="mx-0.5 px-1.5 py-0.5 rounded bg-amber-400/20 dark:bg-amber-400/15 ring-1 ring-amber-500/40 text-amber-800 dark:text-amber-300 text-[0.82em] align-baseline indent-0"
          >
            {part}
          </span>
        );
      }
      return;
    }

    // Footnote reference: [^id]
    const fnMatch = part.match(/^\[\^([^\]\s]+)\]$/);
    if (fnMatch) {
      const id = fnMatch[1];
      const entry = fnMap.get(id);
      const label = entry ? entry.index : id;
      nodes.push(
        <sup key={key} id={`fnref-${id}`} className="ml-0.5 text-[0.72em] font-semibold indent-0">
          <a
            href={`#fn-${id}`}
            onClick={(e) => {
              e.preventDefault();
              document.getElementById(`fn-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
            }}
            className="text-sky-600 dark:text-sky-400 hover:underline px-0.5"
            title={entry ? entry.text : `脚注 ${id}`}
          >
            [{label}]
          </a>
        </sup>
      );
      return;
    }

    // Bold
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      nodes.push(<strong key={key}>{part.slice(2, -2)}</strong>);
      return;
    }

    // Italic
    if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
      nodes.push(<em key={key}>{part.slice(1, -1)}</em>);
      return;
    }

    // Inline code
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      nodes.push(
        <code key={key} className={`px-1 py-0.5 rounded text-[0.88em] font-mono-code ${theme.bgPanel}`}>
          {part.slice(1, -1)}
        </code>
      );
      return;
    }

    nodes.push(<React.Fragment key={key}>{part}</React.Fragment>);
  });

  return nodes;
}

export const MarkdownPreview: React.FC<Props> = ({
  content,
  theme,
  fontSizeClass,
  cjkIndent,
  showParaNums,
  showNotes = true,
}) => {
  const lines = content.split('\n');

  // Pass 1: collect footnote definitions in order of appearance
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

  // Pass 2: render body blocks
  let paraCounter = 0;

  return (
    <div className={`w-full flex-1 font-editorial tracking-[0.01em] ${fontSizeClass} ${theme.textPrimary}`}>
      <div className={`space-y-4 ${showParaNums ? 'pl-10' : ''}`}>
        {bodyLines.map((rawLine, idx) => {
          const trimmed = rawLine.trim();
          if (!trimmed) return null;

          paraCounter += 1;
          const pNum = paraCounter;

          // Horizontal rule / scene break
          if (HR_REGEX.test(rawLine)) {
            return (
              <div key={idx} className="relative py-2">
                {showParaNums && (
                  <span
                    className={`absolute -left-10 top-1/2 -translate-y-1/2 w-8 text-right text-[13px] leading-none font-mono-code tabular-nums opacity-40 ${theme.textMuted}`}
                  >
                    {pNum}
                  </span>
                )}
                <div className={`text-center tracking-[0.6em] text-sm opacity-60 ${theme.textMuted}`}>
                  * * *
                </div>
              </div>
            );
          }

          // Standalone image: ![alt](url)
          const imgLineMatch = rawLine.match(IMAGE_LINE_REGEX);
          if (imgLineMatch) {
            const alt = imgLineMatch[1];
            const src = imgLineMatch[2].replace(/#(?:reversed|逆位)$/i, '');
            const isReversed = /逆位/.test(alt) || /#(?:reversed|逆位)$/i.test(imgLineMatch[2]);
            return (
              <figure key={idx} className="relative my-4 flex flex-col items-center">
                {showParaNums && (
                  <span
                    className={`absolute -left-10 top-2 w-8 text-right text-[13px] leading-none font-mono-code tabular-nums opacity-40 ${theme.textMuted}`}
                  >
                    {pNum}
                  </span>
                )}
                <img
                  src={src}
                  alt={alt}
                  loading="lazy"
                  className={`max-h-[420px] max-w-full rounded-xl border shadow-sm transition-transform ${
                    isReversed ? 'rotate-180' : ''
                  } ${theme.border}`}
                />
                {alt && (
                  <figcaption className={`mt-1.5 text-xs flex items-center gap-1.5 ${theme.textMuted}`}>
                    <span>{alt}</span>
                    {isReversed && !alt.includes('逆位') && (
                      <span className="px-1.5 py-0.5 rounded bg-violet-500/15 text-violet-600 dark:text-violet-300 text-[10px]">
                        逆位
                      </span>
                    )}
                  </figcaption>
                )}
              </figure>
            );
          }

          // Heading
          const hMatch = rawLine.match(HEADING_REGEX);
          if (hMatch) {
            const level = hMatch[1].length;
            const cls =
              level === 1
                ? 'text-2xl font-bold pt-2'
                : level === 2
                ? 'text-xl font-semibold pt-2'
                : 'text-lg font-semibold pt-1';
            return (
              <div key={idx} className="relative">
                {showParaNums && (
                  <span
                    className={`absolute -left-10 top-[0.35em] w-8 text-right text-[13px] leading-none font-mono-code tabular-nums opacity-40 ${theme.textMuted}`}
                  >
                    {pNum}
                  </span>
                )}
                <h3 className={cls}>{renderInline(hMatch[2], fnMap, theme, showNotes, `h-${idx}`)}</h3>
              </div>
            );
          }

          // Blockquote
          const qMatch = rawLine.match(QUOTE_REGEX);
          if (qMatch) {
            return (
              <div key={idx} className="relative">
                {showParaNums && (
                  <span
                    className={`absolute -left-10 top-[0.35em] w-8 text-right text-[13px] leading-none font-mono-code tabular-nums opacity-40 ${theme.textMuted}`}
                  >
                    {pNum}
                  </span>
                )}
                <blockquote className={`border-l-2 pl-4 italic opacity-85 ${theme.border} ${theme.textSecondary}`}>
                  {renderInline(qMatch[1], fnMap, theme, showNotes, `q-${idx}`)}
                </blockquote>
              </div>
            );
          }

          // Standard paragraph
          return (
            <p key={idx} className={`relative ${cjkIndent ? 'indent-[2em]' : ''}`}>
              {showParaNums && (
                <span
                  className={`absolute -left-10 top-[0.32em] w-8 text-right text-[13px] leading-none font-mono-code tabular-nums indent-0 opacity-45 ${theme.textMuted}`}
                >
                  {pNum}
                </span>
              )}
              {renderInline(rawLine, fnMap, theme, showNotes, `p-${idx}`)}
            </p>
          );
        })}
      </div>

      {/* Rendered Footnotes Section */}
      {footnotes.length > 0 && (
        <section className={`mt-10 pt-5 border-t ${theme.border} ${showParaNums ? 'pl-10' : ''}`}>
          <div className={`text-[11px] uppercase tracking-widest font-semibold mb-3 ${theme.textMuted}`}>
            脚注 ({footnotes.length})
          </div>
          <ol className={`space-y-2 text-[0.86em] leading-relaxed ${theme.textSecondary}`}>
            {footnotes.map((fn) => (
              <li key={fn.id} id={`fn-${fn.id}`} className="flex items-start gap-2 rounded px-1 -mx-1">
                <span className="text-sky-600 dark:text-sky-400 font-semibold font-mono-code shrink-0">
                  [{fn.index}]
                </span>
                <div className="min-w-0">
                  <span>{renderInline(fn.text, fnMap, theme, showNotes, `fndef-${fn.id}`)}</span>
                  <a
                    href={`#fnref-${fn.id}`}
                    onClick={(e) => {
                      e.preventDefault();
                      document
                        .getElementById(`fnref-${fn.id}`)
                        ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                    }}
                    className="ml-1.5 text-sky-600 dark:text-sky-400 hover:underline text-[0.9em]"
                    title="返回正文"
                  >
                    ↩
                  </a>
                </div>
              </li>
            ))}
          </ol>
        </section>
      )}
    </div>
  );
};
