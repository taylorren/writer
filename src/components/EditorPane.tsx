import React, { useRef, useState, useEffect, useCallback } from 'react';
import {
  Bold,
  Italic,
  Heading2,
  Quote,
  Minus,
  Search,
  X,
  Type,
  Sparkles,
  StickyNote,
  Layers,
  Save,
  ListOrdered,
  Eye,
  PenLine,
  ImagePlus,
} from 'lucide-react';
import type { DocumentItem, DocumentStatus, StoryEntity } from '../types';
import { countWordsClient, estimateReadingMinutes, type ThemeTokens } from '../theme';
import { extractEmbeddedNotes } from '../utils/ideaChecks';
import { MarkdownPreview } from './MarkdownPreview';
import { ImageInsertPopover } from './ImageInsertPopover';

const SCROLL_STORAGE_KEY = 'inkwell_scroll_positions';
const CARET_STORAGE_KEY = 'inkwell_caret_positions';

function readNumberMap(key: string): Record<string, number> {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function writeNumberMap(key: string, map: Record<string, number>) {
  try {
    localStorage.setItem(key, JSON.stringify(map));
  } catch {
    // ignore storage quota errors
  }
}

const savedScrollPositions = readNumberMap(SCROLL_STORAGE_KEY);
const savedCaretPositions = readNumberMap(CARET_STORAGE_KEY);

interface EditorPaneProps {
  doc: DocumentItem | null;
  entities?: StoryEntity[];
  onChangeDoc: (patch: Partial<Pick<DocumentItem, 'title' | 'content' | 'status'>>) => void;
  onShowCards: () => void;
  jumpSelection?: { docId: string; start: number; end: number; ts: number } | null;
  saveStatus: 'saved' | 'saving' | 'unsaved' | 'error';
  onSaveNow: () => void;
  focusMode: boolean;
  theme: ThemeTokens;
}

export const EditorPane: React.FC<EditorPaneProps> = ({
  doc,
  entities = [],
  onChangeDoc,
  onShowCards,
  jumpSelection,
  saveStatus,
  onSaveNow,
  focusMode,
  theme,
}) => {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const scrollerRef = useRef<HTMLDivElement>(null);
  const mirrorRef = useRef<HTMLDivElement>(null);
  const [fontSize, setFontSize] = useState<'sm' | 'md' | 'lg'>(() => {
    const saved = localStorage.getItem('inkwell_font_size');
    return saved === 'sm' || saved === 'lg' ? saved : 'md';
  });
  const [showParaNums, setShowParaNums] = useState(() => localStorage.getItem('inkwell_para_nums') !== 'false');
  const [previewMode, setPreviewMode] = useState(() => localStorage.getItem('inkwell_preview_mode') === 'true');
  const [showFind, setShowFind] = useState(false);
  const [findText, setFindText] = useState('');
  const [replaceText, setReplaceText] = useState('');
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number; caretStart: number; caretEnd: number } | null>(null);
  const [imagePicker, setImagePicker] = useState<{ x: number; y: number; caretStart: number; caretEnd: number } | null>(null);

  const scrollPersistTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const scroller = scrollerRef.current;
    if (!scroller || !doc) return;
    if (jumpSelection && jumpSelection.docId === doc.id) return;
    const saved = savedScrollPositions[doc.id];
    const savedCaret = savedCaretPositions[doc.id];

    const applyRestore = () => {
      if (scrollerRef.current && typeof saved === 'number') {
        scrollerRef.current.scrollTop = saved;
      }
      if (!previewMode && textareaRef.current && typeof savedCaret === 'number') {
        const clamped = Math.min(savedCaret, doc.content.length);
        textareaRef.current.setSelectionRange(clamped, clamped);
      }
    };

    if (typeof saved === 'number' || typeof savedCaret === 'number') {
      requestAnimationFrame(() => {
        applyRestore();
        requestAnimationFrame(applyRestore);
      });
      // Re-apply once more after layout/images settle on initial reload
      const t = window.setTimeout(applyRestore, 180);
      return () => window.clearTimeout(t);
    }
  }, [doc?.id, previewMode]);

  const handleScrollerScroll = useCallback(() => {
    if (doc && scrollerRef.current) {
      savedScrollPositions[doc.id] = scrollerRef.current.scrollTop;
      if (scrollPersistTimerRef.current !== null) {
        window.clearTimeout(scrollPersistTimerRef.current);
      }
      scrollPersistTimerRef.current = window.setTimeout(() => {
        writeNumberMap(SCROLL_STORAGE_KEY, savedScrollPositions);
        scrollPersistTimerRef.current = null;
      }, 150);
    }
  }, [doc?.id]);

  const saveCaretPosition = useCallback(() => {
    if (doc && textareaRef.current) {
      savedCaretPositions[doc.id] = textareaRef.current.selectionStart ?? 0;
      writeNumberMap(CARET_STORAGE_KEY, savedCaretPositions);
    }
  }, [doc?.id]);

  const insertAtCaret = (snippet: string, start: number, end: number) => {
    if (!doc) return;
    const before = doc.content.slice(0, start);
    const after = doc.content.slice(end);
    const needLeadingNewline = before.length > 0 && !before.endsWith('\n');
    const needTrailingNewline = after.length > 0 && !after.startsWith('\n');
    const finalSnippet = `${needLeadingNewline ? '\n' : ''}${snippet}${needTrailingNewline ? '\n' : ''}`;
    const next = before + finalSnippet + after;
    onChangeDoc({ content: next });
    const nextCaret = before.length + finalSnippet.length;
    requestAnimationFrame(() => {
      const el = textareaRef.current;
      if (el) {
        el.focus({ preventScroll: true });
        el.setSelectionRange(nextCaret, nextCaret);
      }
    });
  };

  useEffect(() => {
    localStorage.setItem('inkwell_font_size', fontSize);
  }, [fontSize]);

  useEffect(() => {
    localStorage.setItem('inkwell_para_nums', String(showParaNums));
  }, [showParaNums]);

  useEffect(() => {
    localStorage.setItem('inkwell_preview_mode', String(previewMode));
  }, [previewMode]);

  const syncHeight = useCallback(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.max(el.scrollHeight, 480)}px`;
  }, []);

  useEffect(() => {
    syncHeight();
  }, [doc?.id, doc?.content, fontSize, showParaNums, previewMode, syncHeight]);

  useEffect(() => {
    window.addEventListener('resize', syncHeight);
    return () => window.removeEventListener('resize', syncHeight);
  }, [syncHeight]);

  useEffect(() => {
    if (!jumpSelection || !doc || jumpSelection.docId !== doc.id) return;
    if (previewMode) setPreviewMode(false);
    const el = textareaRef.current;
    const scroller = scrollerRef.current;
    if (!el || !scroller) return;
    requestAnimationFrame(() => {
      el.focus({ preventScroll: true });
      el.setSelectionRange(jumpSelection.start, jumpSelection.end);

      const lineIdx = doc.content.slice(0, jumpSelection.start).split('\n').length - 1;
      const targetLineEl = mirrorRef.current?.children[lineIdx] as HTMLElement | undefined;
      if (targetLineEl) {
        const scrollerRect = scroller.getBoundingClientRect();
        const lineRect = targetLineEl.getBoundingClientRect();
        const targetTop = scroller.scrollTop + (lineRect.top - scrollerRect.top) - 120;
        scroller.scrollTo({ top: Math.max(0, targetTop), behavior: 'smooth' });
      } else {
        const ratio = doc.content.length > 0 ? jumpSelection.start / doc.content.length : 0;
        scroller.scrollTo({
          top: Math.max(0, ratio * scroller.scrollHeight - 160),
          behavior: 'smooth',
        });
      }
    });
  }, [jumpSelection, doc?.id]);

  if (!doc) {
    return (
      <div className={`flex-1 flex flex-col items-center justify-center p-8 text-center ${theme.bgApp}`}>
        <Sparkles className={`w-10 h-10 mb-3 opacity-30 ${theme.textMuted}`} />
        <p className={`text-base font-medium ${theme.textSecondary}`}>请在左侧选择一个章节、场景或段落开始写作</p>
        <p className={`text-sm mt-1 ${theme.textMuted}`}>也可以点击目录栏右上角新建内容。</p>
      </div>
    );
  }

  const wrapSelection = (before: string, after = '') => {
    const el = textareaRef.current;
    if (!el) return;
    const start = el.selectionStart;
    const end = el.selectionEnd;
    const selected = doc.content.slice(start, end);
    const replacement = `${before}${selected || 'text'}${after}`;
    const nextContent = doc.content.slice(0, start) + replacement + doc.content.slice(end);
    onChangeDoc({ content: nextContent });
    requestAnimationFrame(() => {
      el.focus();
      const cursorStart = start + before.length;
      const cursorEnd = cursorStart + (selected ? selected.length : 4);
      el.setSelectionRange(cursorStart, cursorEnd);
    });
  };

  const insertAtLine = (prefix: string) => {
    const el = textareaRef.current;
    if (!el) return;
    const start = el.selectionStart;
    const nextContent = doc.content.slice(0, start) + prefix + doc.content.slice(start);
    onChangeDoc({ content: nextContent });
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(start + prefix.length, start + prefix.length);
    });
  };

  const handleReplaceAll = () => {
    if (!findText) return;
    const nextContent = doc.content.split(findText).join(replaceText);
    onChangeDoc({ content: nextContent });
  };

  const words = countWordsClient(doc.content);
  const chars = doc.content.length;
  const readingMins = estimateReadingMinutes(doc.content);
  const inlineNoteCount = extractEmbeddedNotes([doc]).length;
  const matchCount = findText ? doc.content.split(findText).length - 1 : 0;

  const saveLabel =
    saveStatus === 'saving'
      ? '保存中…'
      : saveStatus === 'unsaved'
      ? '已修改'
      : saveStatus === 'error'
      ? '保存失败'
      : '已保存';

  const saveBadgeCls =
    saveStatus === 'unsaved'
      ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
      : saveStatus === 'error'
      ? 'bg-red-500/15 text-red-600 dark:text-red-400'
      : saveStatus === 'saving'
      ? 'bg-sky-500/15 text-sky-600 dark:text-sky-400'
      : 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400';

  const fontSizeClass =
    fontSize === 'sm'
      ? 'text-[18px] leading-[1.55]'
      : fontSize === 'lg'
      ? 'text-[24px] leading-[1.65]'
      : 'text-[20px] leading-[1.6]';

  const hasBlankLineSpacing = /\n\n/.test(doc.content);

  const isIndentableLine = (line: string) => {
    const trimmed = line.trim();
    if (!trimmed) return false;
    if (/^#{1,6}\s/.test(trimmed)) return false;
    if (/^>\s?/.test(trimmed)) return false;
    if (/^(?:\*\s*\*\s*\*|-{3,}|_{3,})$/.test(trimmed)) return false;
    if (/^\[\^[^\]\s]+\]:/.test(trimmed)) return false;
    if (/^\[\[(?:note|注)\s*[:：][\s\S]*?\]\]$/i.test(trimmed)) return false;
    if (/^<!--[\s\S]*?-->$/.test(trimmed)) return false;
    return true;
  };

  const hasCjkIndent = doc.content
    .split('\n')
    .some((line) => isIndentableLine(line) && line.startsWith('\u3000\u3000'));

  const toggleCjkIndent = () => {
    const lines = doc.content.split('\n');
    const next = lines
      .map((line) => {
        if (!isIndentableLine(line)) return line;
        if (hasCjkIndent) {
          return line.replace(/^\u3000{2}/, '');
        }
        return `\u3000\u3000${line.replace(/^\u3000+/, '')}`;
      })
      .join('\n');
    onChangeDoc({ content: next });
  };

  const toggleParagraphSpacing = () => {
    const lines = doc.content.split('\n');
    const next = hasBlankLineSpacing
      ? lines.filter((l, i) => l.trim() !== '' || (i > 0 && lines[i - 1].trim() === '')).join('\n')
      : lines
          .map((l) => l.trimEnd())
          .filter((l) => l.length > 0)
          .join('\n\n');
    onChangeDoc({ content: next });
  };

  return (
    <main className={`flex-1 flex flex-col min-w-0 ${theme.bgApp}`}>
      {/* Subtle formatting toolbar */}
      {!focusMode && (
        <div className={`px-4 py-1.5 border-b flex items-center justify-between gap-2 ${theme.border} ${theme.bgApp}`}>
          <div className="flex items-center gap-0.5">
            <button
              onClick={onShowCards}
              title="切换到写作卡片视图"
              className={`px-2 py-1 mr-1 rounded text-[11px] font-medium flex items-center gap-1 ${theme.accentSoft} hover:opacity-90`}
            >
              <Layers className="w-3.5 h-3.5" /> 写作卡片
            </button>
            <button
              onClick={() => wrapSelection('**', '**')}
              title="加粗 (**text**)"
              className={`p-1.5 rounded ${theme.bgHover} ${theme.textSecondary}`}
            >
              <Bold className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => wrapSelection('*', '*')}
              title="斜体 (*text*)"
              className={`p-1.5 rounded ${theme.bgHover} ${theme.textSecondary}`}
            >
              <Italic className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => insertAtLine('\n## ')}
              title="小标题"
              className={`p-1.5 rounded ${theme.bgHover} ${theme.textSecondary}`}
            >
              <Heading2 className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => insertAtLine('\n> ')}
              title="引用"
              className={`p-1.5 rounded ${theme.bgHover} ${theme.textSecondary}`}
            >
              <Quote className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => insertAtLine('\n\n* * *\n\n')}
              title="插入分节符 (* * *)"
              className={`px-2 py-1 rounded text-[11px] font-medium flex items-center gap-1 ${theme.bgHover} ${theme.textSecondary}`}
            >
              <Minus className="w-3.5 h-3.5" /> 分节符
            </button>
            <button
              onClick={() => wrapSelection('「', '」')}
              title="直角引号 (「」)"
              className={`px-1.5 py-1 rounded text-[11px] font-medium ${theme.bgHover} ${theme.textSecondary}`}
            >
              「」
            </button>
            <button
              onClick={() => wrapSelection('[[note: ', ']]')}
              title="插入文中批注 ([[note: …]])"
              className={`px-2 py-1 rounded text-[11px] font-medium flex items-center gap-1 ${theme.bgHover} ${theme.textSecondary}`}
            >
              <StickyNote className="w-3.5 h-3.5" /> 批注
            </button>
            <button
              onClick={(e) => {
                const el = textareaRef.current;
                const rect = e.currentTarget.getBoundingClientRect();
                setImagePicker({
                  x: rect.left,
                  y: rect.bottom + 6,
                  caretStart: el?.selectionStart ?? doc.content.length,
                  caretEnd: el?.selectionEnd ?? doc.content.length,
                });
              }}
              title="搜索并插入塔罗牌 / 图片（支持正位/逆位）"
              className={`px-2 py-1 rounded text-[11px] font-medium flex items-center gap-1 ${theme.bgHover} ${theme.textSecondary}`}
            >
              <ImagePlus className="w-3.5 h-3.5" /> 图片
            </button>
          </div>

          <div className="flex items-center gap-1">
            <button
              onClick={() => setPreviewMode(!previewMode)}
              title={previewMode ? '切换回编辑模式' : '预览 Markdown 渲染效果（含脚注）'}
              className={`px-2 py-1 rounded text-[11px] font-medium flex items-center gap-1 ${
                previewMode ? theme.accent : `${theme.bgHover} ${theme.textSecondary}`
              }`}
            >
              {previewMode ? <PenLine className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              {previewMode ? '编辑' : '预览'}
            </button>
            <button
              onClick={() => setShowParaNums(!showParaNums)}
              title="切换段落编号"
              className={`px-2 py-1 rounded text-[11px] font-medium flex items-center gap-1 ${
                showParaNums ? theme.accentSoft : `${theme.bgHover} ${theme.textSecondary}`
              }`}
            >
              <ListOrdered className="w-3.5 h-3.5" /> 段号
            </button>
            <button
              onClick={toggleParagraphSpacing}
              title={hasBlankLineSpacing ? '收紧段间距（单换行）' : '拉开段间距（段间空行）'}
              className={`px-2 py-1 rounded text-[11px] font-medium ${
                hasBlankLineSpacing ? theme.accentSoft : `${theme.bgHover} ${theme.textSecondary}`
              }`}
            >
              段距
            </button>
            <button
              onClick={toggleCjkIndent}
              title={hasCjkIndent ? '取消所有段落首行缩进（删除　　）' : '所有正文段落首行缩进两字（插入　　）'}
              className={`px-2 py-1 rounded text-[11px] font-medium ${
                hasCjkIndent ? theme.accentSoft : `${theme.bgHover} ${theme.textSecondary}`
              }`}
            >
              缩进
            </button>
            <button
              onClick={() => setFontSize(fontSize === 'sm' ? 'md' : fontSize === 'md' ? 'lg' : 'sm')}
              title="切换字号大小"
              className={`px-2 py-1 rounded text-xs flex items-center gap-1 ${theme.bgHover} ${theme.textSecondary}`}
            >
              <Type className="w-3.5 h-3.5" />
              <span className="text-[10px]">{fontSize === 'sm' ? '小' : fontSize === 'lg' ? '大' : '中'}</span>
            </button>
            <button
              onClick={() => setShowFind(!showFind)}
              title="查找与替换"
              className={`p-1.5 rounded ${showFind ? theme.accentSoft : `${theme.bgHover} ${theme.textSecondary}`}`}
            >
              <Search className="w-3.5 h-3.5" />
            </button>

            <span className={`mx-1 h-3.5 w-px ${theme.border} bg-current opacity-20`} />

            <button
              onClick={onSaveNow}
              title="立即保存 (Ctrl+S)"
              className={`p-1.5 rounded transition ${
                saveStatus === 'unsaved' || saveStatus === 'error'
                  ? theme.accent
                  : `${theme.bgHover} ${theme.textSecondary}`
              }`}
            >
              <Save className="w-3.5 h-3.5" />
            </button>
            <span className={`text-[11px] font-medium px-2 py-0.5 rounded-full ${saveBadgeCls}`}>
              {saveLabel}
            </span>
          </div>
        </div>
      )}

      {/* Find & Replace bar */}
      {showFind && !focusMode && (
        <div className={`px-4 py-2 border-b flex flex-wrap items-center gap-2 ${theme.bgPanel} ${theme.border}`}>
          <input
            value={findText}
            onChange={(e) => setFindText(e.target.value)}
            placeholder="查找…"
            className={`px-2.5 py-1 rounded border text-xs outline-none w-44 ${theme.inputBg} ${theme.border} ${theme.textPrimary}`}
          />
          <input
            value={replaceText}
            onChange={(e) => setReplaceText(e.target.value)}
            placeholder="替换为…"
            className={`px-2.5 py-1 rounded border text-xs outline-none w-44 ${theme.inputBg} ${theme.border} ${theme.textPrimary}`}
          />
          <button
            onClick={handleReplaceAll}
            disabled={!findText}
            className={`px-2.5 py-1 rounded text-xs font-medium disabled:opacity-40 ${theme.accent}`}
          >
            全部替换
          </button>
          {findText && (
            <span className={`text-xs ${theme.textMuted}`}>找到 {matchCount} 处</span>
          )}
          <button onClick={() => setShowFind(false)} className={`ml-auto p-1 rounded ${theme.bgHover} ${theme.textMuted}`}>
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Centered Editorial Writing Canvas */}
      <div ref={scrollerRef} onScroll={handleScrollerScroll} className="flex-1 overflow-y-auto px-6 sm:px-12 py-8 sm:py-12">
        <div className="max-w-3xl mx-auto flex flex-col min-h-full">
          <div className="flex items-center justify-between gap-3 mb-2">
            <div className="flex items-center gap-2">
              <span className={`text-[11px] uppercase tracking-widest font-semibold ${theme.textMuted}`}>
                {doc.kind === 'chapter'
                  ? '章节'
                  : doc.kind === 'scene'
                  ? '场景'
                  : doc.kind === 'section'
                  ? '段落'
                  : '随手笔记'}
              </span>
              {inlineNoteCount > 0 && (
                <span className={`text-[10px] px-2 py-0.5 rounded-full ${theme.accentSoft}`}>
                  {inlineNoteCount} 条文中批注
                </span>
              )}
            </div>

            {!focusMode && (
              <select
                value={doc.status}
                onChange={(e) => onChangeDoc({ status: e.target.value as DocumentStatus })}
                className={`text-[11px] font-medium px-2 py-0.5 rounded-full border outline-none cursor-pointer ${theme.bgPanel} ${theme.border} ${theme.textSecondary}`}
              >
                <option value="draft">草稿</option>
                <option value="revising">修改中</option>
                <option value="final">定稿</option>
              </select>
            )}
          </div>
          <input
            value={doc.title}
            onChange={(e) => onChangeDoc({ title: e.target.value })}
            placeholder="无标题…"
            className={`w-full bg-transparent border-none outline-none font-editorial text-2xl sm:text-3xl font-semibold mb-6 ${theme.textPrimary}`}
          />

          {previewMode ? (
            <MarkdownPreview
              content={doc.content}
              theme={theme}
              fontSizeClass={fontSizeClass}
              cjkIndent={false}
              showParaNums={showParaNums}
            />
          ) : (
          <div
            className={`relative w-full flex-1 ${showParaNums ? 'pl-10' : ''}`}
            onContextMenuCapture={(e) => {
              e.preventDefault();
              e.stopPropagation();
              const el = textareaRef.current;
              setContextMenu({
                x: e.clientX,
                y: e.clientY,
                caretStart: el?.selectionStart ?? doc.content.length,
                caretEnd: el?.selectionEnd ?? doc.content.length,
              });
            }}
          >
            <div
              ref={mirrorRef}
              aria-hidden="true"
              className={`pointer-events-none select-none absolute inset-0 ${
                showParaNums ? 'pl-10' : ''
              } font-editorial tracking-[0.01em] ${fontSizeClass}`}
            >
              {(() => {
                let paraCounter = 0;
                const tokenRegex = /(\[\[(?:note|注)\s*[:：][\s\S]*?\]\]|<!--[\s\S]*?-->|\[\^[^\]\s]+\](?!:))/gi;
                const footnoteDefRegex = /^(\s*\[\^[^\]\s]+\]:)(.*)$/;

                return doc.content.split('\n').map((line, idx) => {
                  const isNonEmpty = line.trim().length > 0;
                  if (isNonEmpty) paraCounter += 1;

                  const defMatch = line.match(footnoteDefRegex);
                  const parts = line && !defMatch ? line.split(tokenRegex) : [''];

                  return (
                    <div key={idx} className="relative">
                      {showParaNums && isNonEmpty && (
                        <span
                          className={`absolute -left-10 top-[0.28em] w-8 text-right text-[13px] leading-none font-mono-code tabular-nums indent-0 opacity-55 ${theme.textMuted}`}
                        >
                          {paraCounter}
                        </span>
                      )}
                      <span className="whitespace-pre-wrap break-words">
                        {line.length === 0 ? (
                          <span className="invisible">{'\u200b'}</span>
                        ) : defMatch ? (
                          <>
                            <mark className="text-transparent bg-sky-400/25 dark:bg-sky-400/20 rounded-xs ring-1 ring-sky-500/40">
                              {defMatch[1]}
                            </mark>
                            <mark className="text-transparent bg-sky-400/10 dark:bg-sky-400/10 rounded-xs">
                              {defMatch[2]}
                            </mark>
                          </>
                        ) : (
                          parts.map((part, pIdx) => {
                            const isNotePart =
                              /^\[\[(?:note|注)\s*[:：][\s\S]*?\]\]$/i.test(part) ||
                              /^<!--[\s\S]*?-->$/.test(part);
                            const isFootnoteRef = /^\[\^[^\]\s]+\]$/.test(part);
                            if (isNotePart) {
                              return (
                                <mark
                                  key={pIdx}
                                  className="text-transparent bg-amber-400/25 dark:bg-amber-400/20 rounded-xs ring-1 ring-amber-500/40"
                                >
                                  {part}
                                </mark>
                              );
                            }
                            if (isFootnoteRef) {
                              return (
                                <mark
                                  key={pIdx}
                                  className="text-transparent bg-sky-400/25 dark:bg-sky-400/20 rounded-xs ring-1 ring-sky-500/40"
                                >
                                  {part}
                                </mark>
                              );
                            }
                            return (
                              <span key={pIdx} className="invisible">
                                {part}
                              </span>
                            );
                          })
                        )}
                      </span>
                    </div>
                  );
                });
              })()}
            </div>

            <textarea
              ref={textareaRef}
              value={doc.content}
              onChange={(e) => {
                onChangeDoc({ content: e.target.value });
                saveCaretPosition();
              }}
              onClick={saveCaretPosition}
              onKeyUp={saveCaretPosition}
              onBlur={saveCaretPosition}
              placeholder={
                doc.kind === 'chapter'
                  ? '可在此写章节题记或导语，或在左侧目录选择具体场景开始写作…'
                  : '从这里开始落笔…（可用 [[note: …]] 在文中随时插入批注）'
              }
              spellCheck
              className={`relative w-full min-h-[480px] overflow-hidden bg-transparent border-none outline-none resize-none font-editorial tracking-[0.01em] ${fontSizeClass} ${theme.textPrimary} placeholder:opacity-35`}
            />
          </div>
          )}
        </div>
      </div>

      {/* Right-click context menu */}
      {contextMenu && (
        <div
          className="fixed inset-0 z-50"
          onMouseDown={() => setContextMenu(null)}
          onContextMenu={(e) => {
            e.preventDefault();
            setContextMenu(null);
          }}
        >
          <div
            style={{
              left: Math.max(8, Math.min(contextMenu.x, window.innerWidth - 200)),
              top: Math.max(8, Math.min(contextMenu.y, window.innerHeight - 110)),
            }}
            onMouseDown={(e) => e.stopPropagation()}
            className={`fixed w-48 rounded-xl border shadow-xl p-1 ${theme.bgElevated} ${theme.border}`}
          >
            <button
              onClick={() => {
                const { x, y, caretStart, caretEnd } = contextMenu;
                setContextMenu(null);
                setImagePicker({ x, y, caretStart, caretEnd });
              }}
              className={`w-full text-left px-2.5 py-2 rounded-lg text-xs font-medium flex items-center gap-2 ${theme.textPrimary} ${theme.bgHover}`}
            >
              <ImagePlus className="w-3.5 h-3.5" /> 插入图片 / 塔罗牌…
            </button>
            <button
              onClick={() => {
                const { caretStart, caretEnd } = contextMenu;
                setContextMenu(null);
                insertAtCaret('[[note: ]]', caretStart, caretEnd);
              }}
              className={`w-full text-left px-2.5 py-2 rounded-lg text-xs font-medium flex items-center gap-2 ${theme.textPrimary} ${theme.bgHover}`}
            >
              <StickyNote className="w-3.5 h-3.5" /> 插入批注 [[note: ]]
            </button>
          </div>
        </div>
      )}

      {/* Floating Image / Tarot Picker */}
      {imagePicker && (
        <ImageInsertPopover
          x={imagePicker.x}
          y={imagePicker.y}
          entities={entities}
          onInsert={(md) => insertAtCaret(md, imagePicker.caretStart, imagePicker.caretEnd)}
          onClose={() => setImagePicker(null)}
          theme={theme}
        />
      )}

      {/* Bottom Status Bar */}
      <footer
        className={`px-4 py-1.5 border-t flex items-center justify-between text-[11px] tabular-nums ${theme.border} ${theme.bgPanel} ${theme.textMuted}`}
      >
        <div className="flex items-center gap-4">
          <span>{words.toLocaleString()} 字</span>
          <span>{chars.toLocaleString()} 字符</span>
          <span>约 {readingMins} 分钟阅读</span>
        </div>
        {doc.target_words > 0 && (
          <div>
            本篇目标：{words.toLocaleString()} / {doc.target_words.toLocaleString()} (
            {Math.min(100, Math.round((words / doc.target_words) * 100))}%)
          </div>
        )}
      </footer>
    </main>
  );
};
