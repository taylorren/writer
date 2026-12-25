import React, { useEffect, useMemo, useState } from 'react';
import { X, Download, FolderOpen, FileText, StickyNote, Check, Printer } from 'lucide-react';
import type { DocumentItem, Project } from '../types';
import type { ThemeTokens } from '../theme';
import { api } from '../api';
import { printDocumentsToPdf } from '../utils/exportPdf';

interface ExportMarkdownModalProps {
  open: boolean;
  project: Project;
  documents: DocumentItem[];
  activeDocId: string | null;
  onClose: () => void;
  onFlushSave: () => Promise<void>;
  theme: ThemeTokens;
}

export const ExportMarkdownModal: React.FC<ExportMarkdownModalProps> = ({
  open,
  project,
  documents,
  activeDocId,
  onClose,
  onFlushSave,
  theme,
}) => {
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [includeNotes, setIncludeNotes] = useState(false);
  const [exporting, setExporting] = useState(false);

  const manuscriptDocs = useMemo(
    () => documents.filter((d) => d.kind !== 'note'),
    [documents]
  );
  const noteDocs = useMemo(
    () => documents.filter((d) => d.kind === 'note'),
    [documents]
  );
  const topLevelDocs = useMemo(
    () => documents.filter((d) => !d.parent_id && d.kind !== 'note'),
    [documents]
  );
  const childrenMap = useMemo(() => {
    const map = new Map<string, DocumentItem[]>();
    for (const d of documents) {
      if (d.parent_id) {
        const list = map.get(d.parent_id) ?? [];
        list.push(d);
        map.set(d.parent_id, list);
      }
    }
    return map;
  }, [documents]);

  useEffect(() => {
    if (!open) return;
    setSelectedIds(new Set(manuscriptDocs.map((d) => d.id)));
  }, [open, manuscriptDocs]);

  if (!open) return null;

  const toggleDoc = (doc: DocumentItem) => {
    const children = childrenMap.get(doc.id) ?? [];
    setSelectedIds((prev) => {
      const next = new Set(prev);
      const isSelected = next.has(doc.id);
      if (doc.kind === 'chapter' && children.length > 0) {
        const allChildrenSelected = children.every((c) => next.has(c.id));
        const shouldSelect = !(isSelected && allChildrenSelected);
        if (shouldSelect) {
          next.add(doc.id);
          for (const c of children) next.add(c.id);
        } else {
          next.delete(doc.id);
          for (const c of children) next.delete(c.id);
        }
      } else {
        if (isSelected) {
          next.delete(doc.id);
        } else {
          next.add(doc.id);
        }
      }
      return next;
    });
  };

  const selectAllManuscript = () => {
    setSelectedIds(new Set(manuscriptDocs.map((d) => d.id)));
  };

  const selectCurrentOnly = () => {
    if (!activeDocId) return;
    const active = documents.find((d) => d.id === activeDocId);
    if (!active) return;
    const next = new Set<string>([active.id]);
    if (active.kind === 'chapter') {
      for (const c of childrenMap.get(active.id) ?? []) {
        next.add(c.id);
      }
    }
    setSelectedIds(next);
  };

  const selectNone = () => {
    setSelectedIds(new Set());
  };

  const selectedCount = selectedIds.size;
  const selectedWords = documents.reduce(
    (sum, d) => sum + (selectedIds.has(d.id) ? d.word_count || 0 : 0),
    0
  );

  const isAllManuscriptExact =
    manuscriptDocs.length > 0 &&
    selectedIds.size === manuscriptDocs.length &&
    manuscriptDocs.every((d) => selectedIds.has(d.id));

  const handleExport = async () => {
    if (selectedCount === 0 || exporting) return;
    setExporting(true);
    try {
      await onFlushSave();
      const orderedSelectedIds = documents
        .filter((d) => selectedIds.has(d.id))
        .map((d) => d.id);
      const url = api.exportUrl(
        project.id,
        'markdown',
        includeNotes,
        isAllManuscriptExact ? undefined : orderedSelectedIds
      );
      const a = document.createElement('a');
      a.href = url;
      a.rel = 'noopener';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      onClose();
    } finally {
      setExporting(false);
    }
  };

  const handleExportPdf = async () => {
    if (selectedCount === 0 || exporting) return;
    setExporting(true);
    try {
      await onFlushSave();
      const orderedDocs = documents.filter((d) => selectedIds.has(d.id));
      await printDocumentsToPdf(project, orderedDocs, includeNotes, !isAllManuscriptExact);
      onClose();
    } finally {
      setExporting(false);
    }
  };

  const renderRow = (doc: DocumentItem, isChild = false) => {
    const children = childrenMap.get(doc.id) ?? [];
    const isChapter = doc.kind === 'chapter';
    const checked = selectedIds.has(doc.id);
    const chapterWords = isChapter
      ? (doc.word_count || 0) + children.reduce((s, c) => s + (c.word_count || 0), 0)
      : doc.word_count || 0;
    const partial =
      isChapter &&
      children.length > 0 &&
      children.some((c) => selectedIds.has(c.id)) &&
      !(checked && children.every((c) => selectedIds.has(c.id)));

    return (
      <div key={doc.id}>
        <label
          onClick={(e) => {
            e.preventDefault();
            toggleDoc(doc);
          }}
          className={`flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg cursor-pointer text-sm transition ${
            isChild ? 'pl-8' : ''
          } ${theme.bgHover}`}
        >
          <div className="flex items-center gap-2 min-w-0">
            <span
              className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 transition ${
                checked || partial
                  ? `${theme.accent} border-transparent`
                  : `${theme.border} bg-transparent`
              }`}
            >
              {checked ? (
                <Check className="w-3 h-3 stroke-[2.5]" />
              ) : partial ? (
                <span className="w-2 h-0.5 rounded-full bg-current" />
              ) : null}
            </span>
            {isChapter ? (
              <FolderOpen className={`w-3.5 h-3.5 shrink-0 ${theme.textSecondary}`} />
            ) : doc.kind === 'note' ? (
              <StickyNote className={`w-3.5 h-3.5 shrink-0 ${theme.textMuted}`} />
            ) : (
              <FileText className={`w-3.5 h-3.5 shrink-0 ${theme.textMuted}`} />
            )}
            <span className={`truncate ${isChapter ? 'font-medium' : ''} ${theme.textPrimary}`}>
              {doc.title}
            </span>
          </div>
          <span className={`text-[11px] tabular-nums shrink-0 ${theme.textMuted}`}>
            {chapterWords > 0 ? `${chapterWords.toLocaleString()} 字` : '空'}
          </span>
        </label>

        {isChapter && children.length > 0 && (
          <div className="space-y-0.5">
            {children.map((child) => renderRow(child, true))}
          </div>
        )}
      </div>
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`w-full max-w-lg rounded-2xl border shadow-2xl p-5 flex flex-col max-h-[85vh] ${theme.bgElevated} ${theme.border}`}
      >
        <div className="flex items-center justify-between mb-3 shrink-0">
          <div>
            <h2 className={`text-base font-semibold ${theme.textPrimary}`}>导出章节</h2>
            <p className={`text-xs mt-0.5 ${theme.textMuted}`}>
              勾选需要导出的章节或片段，导出为 Markdown (.md) 或 PDF
            </p>
          </div>
          <button onClick={onClose} className={`p-1 rounded-lg ${theme.bgHover} ${theme.textMuted}`}>
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Quick selection bar */}
        <div className="flex flex-wrap items-center gap-1.5 mb-3 shrink-0">
          <button
            type="button"
            onClick={selectAllManuscript}
            className={`px-2.5 py-1 rounded-lg text-xs font-medium border ${theme.border} ${theme.bgHover} ${theme.textSecondary}`}
          >
            全选正文
          </button>
          <button
            type="button"
            onClick={selectCurrentOnly}
            disabled={!activeDocId}
            className={`px-2.5 py-1 rounded-lg text-xs font-medium border disabled:opacity-40 ${theme.border} ${theme.bgHover} ${theme.textSecondary}`}
          >
            仅选当前
          </button>
          <button
            type="button"
            onClick={selectNone}
            className={`px-2.5 py-1 rounded-lg text-xs font-medium border ${theme.border} ${theme.bgHover} ${theme.textSecondary}`}
          >
            全不选
          </button>
        </div>

        {/* Document checklist */}
        <div className={`flex-1 min-h-0 overflow-y-auto rounded-xl border p-2 space-y-0.5 ${theme.border} ${theme.bgPanel}`}>
          {topLevelDocs.length === 0 && noteDocs.length === 0 ? (
            <div className={`py-8 text-center text-xs ${theme.textMuted}`}>暂无可导出的文档。</div>
          ) : (
            <>
              {topLevelDocs.map((doc) => renderRow(doc, false))}
              {noteDocs.length > 0 && (
                <div className={`pt-2 mt-2 border-t ${theme.border}`}>
                  <div className={`px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider ${theme.textMuted}`}>
                    随手笔记
                  </div>
                  {noteDocs.map((doc) => renderRow(doc, false))}
                </div>
              )}
            </>
          )}
        </div>

        {/* Options */}
        <label className="mt-3 flex items-center gap-2 text-xs cursor-pointer select-none shrink-0">
          <input
            type="checkbox"
            checked={includeNotes}
            onChange={(e) => setIncludeNotes(e.target.checked)}
            className="rounded accent-amber-600"
          />
          <span className={theme.textSecondary}>
            保留文中批注（<code className="font-mono-code">[[note: …]]</code> 与 HTML 注释）
          </span>
        </label>

        {/* Footer */}
        <div className={`mt-4 pt-3 border-t ${theme.border} flex items-center justify-between gap-3 shrink-0`}>
          <div className={`text-xs tabular-nums ${theme.textMuted}`}>
            已选 <strong className={theme.textPrimary}>{selectedCount}</strong> 项 ·{' '}
            <strong className={theme.textPrimary}>{selectedWords.toLocaleString()}</strong> 字
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium ${theme.textSecondary} ${theme.bgHover}`}
            >
              取消
            </button>
            <button
              type="button"
              onClick={handleExportPdf}
              disabled={selectedCount === 0 || exporting}
              title="打开浏览器打印对话框，选择“另存为 PDF”"
              className={`px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 border transition disabled:opacity-40 ${theme.border} ${theme.bgHover} ${theme.textPrimary}`}
            >
              <Printer className="w-3.5 h-3.5" />
              导出 PDF
            </button>
            <button
              type="button"
              onClick={handleExport}
              disabled={selectedCount === 0 || exporting}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 transition disabled:opacity-40 ${theme.accent}`}
            >
              <Download className="w-3.5 h-3.5" />
              {exporting ? '正在导出…' : '导出 .md'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
