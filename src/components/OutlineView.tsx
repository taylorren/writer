import React from 'react';
import { PenTool, Plus, FolderOpen, FileText, ArrowUp, ArrowDown } from 'lucide-react';
import type { DocumentItem, DocumentKind, DocumentStatus, Project } from '../types';
import type { ThemeTokens } from '../theme';

interface OutlineViewProps {
  project: Project;
  documents: DocumentItem[];
  onOpenDoc: (id: string) => void;
  onUpdateDoc: (
    id: string,
    patch: Partial<Pick<DocumentItem, 'synopsis' | 'status' | 'target_words' | 'parent_id' | 'kind'>>
  ) => void;
  onMoveDoc: (id: string, direction: 'up' | 'down') => void;
  onCreateDoc: (kind: DocumentKind, parentId?: string | null) => void;
  theme: ThemeTokens;
}

const STATUS_BADGE: Record<DocumentStatus, string> = {
  draft: 'bg-amber-500/15 text-amber-600 dark:text-amber-400',
  revising: 'bg-sky-500/15 text-sky-600 dark:text-sky-400',
  final: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400',
};

export const OutlineView: React.FC<OutlineViewProps> = ({
  project,
  documents,
  onOpenDoc,
  onUpdateDoc,
  onMoveDoc,
  onCreateDoc,
  theme,
}) => {
  const manuscriptDocs = documents.filter((d) => d.kind !== 'note');
  const chapters = manuscriptDocs.filter((d) => d.kind === 'chapter');
  const totalWords = manuscriptDocs.reduce((sum, d) => sum + (d.word_count || 0), 0);

  // Build ordered list respecting parent -> children hierarchy
  const topLevel = manuscriptDocs.filter((d) => !d.parent_id);
  const childrenMap = new Map<string, DocumentItem[]>();
  for (const d of manuscriptDocs) {
    if (d.parent_id) {
      const list = childrenMap.get(d.parent_id) ?? [];
      list.push(d);
      childrenMap.set(d.parent_id, list);
    }
  }

  const orderedRows: Array<{ doc: DocumentItem; depth: number }> = [];
  for (const top of topLevel) {
    orderedRows.push({ doc: top, depth: 0 });
    for (const child of childrenMap.get(top.id) ?? []) {
      orderedRows.push({ doc: child, depth: 1 });
    }
  }
  // Fallback for any orphaned items
  const seenIds = new Set(orderedRows.map((r) => r.doc.id));
  for (const d of manuscriptDocs) {
    if (!seenIds.has(d.id)) orderedRows.push({ doc: d, depth: 0 });
  }

  return (
    <div className={`flex-1 overflow-y-auto p-6 sm:p-8 ${theme.bgApp}`}>
      <div className="max-w-5xl mx-auto">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
          <div>
            <h1 className={`font-editorial text-2xl font-semibold ${theme.textPrimary}`}>
              {project.type === 'novel' ? '大纲编排（顺序与层次）' : '文章结构大纲'}
            </h1>
            <p className={`text-sm mt-0.5 ${theme.textMuted}`}>
              自动同步写作区全部文档（共 {manuscriptDocs.length} 篇 · {totalWords.toLocaleString()} 字），可在此调整先后顺序与归属层级。
            </p>
          </div>

          <div className="flex items-center gap-2">
            {project.type === 'novel' && (
              <button
                onClick={() => onCreateDoc('chapter', null)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 border ${theme.border} ${theme.bgElevated} ${theme.textPrimary} ${theme.bgHover}`}
              >
                <Plus className="w-3.5 h-3.5" /> 新建章节分组
              </button>
            )}
            <button
              onClick={() => onCreateDoc(project.type === 'article' ? 'section' : 'scene', null)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 ${theme.accent}`}
            >
              <Plus className="w-3.5 h-3.5" /> 新建写作片段
            </button>
          </div>
        </div>

        <div className="space-y-3">
          {orderedRows.map(({ doc, depth }) => {
            const pct =
              doc.target_words > 0 ? Math.min(100, Math.round((doc.word_count / doc.target_words) * 100)) : 0;
            const isChapter = doc.kind === 'chapter';

            return (
              <div
                key={doc.id}
                className={`rounded-xl border p-4 transition shadow-xs ${
                  depth > 0 ? 'ml-6 sm:ml-10' : ''
                } ${isChapter ? theme.bgPanel : theme.bgElevated} ${theme.border}`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                  <div className="flex items-center gap-2 min-w-0">
                    {isChapter ? (
                      <FolderOpen className={`w-4 h-4 shrink-0 ${theme.textSecondary}`} />
                    ) : (
                      <FileText className={`w-4 h-4 shrink-0 ${theme.textMuted}`} />
                    )}
                    <h3 className={`font-semibold text-sm truncate ${theme.textPrimary}`}>{doc.title}</h3>
                    <span className={`text-[11px] tabular-nums ${theme.textMuted}`}>
                      ({doc.word_count.toLocaleString()} 字)
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {project.type === 'novel' && !isChapter && (
                      <select
                        value={doc.parent_id ?? ''}
                        onChange={(e) => onUpdateDoc(doc.id, { parent_id: e.target.value || null })}
                        title="调整所属章节分组"
                        className={`text-[11px] px-2 py-0.5 rounded-lg border outline-none ${theme.inputBg} ${theme.border} ${theme.textSecondary}`}
                      >
                        <option value="">顶层（独立片段）</option>
                        {chapters.map((ch) => (
                          <option key={ch.id} value={ch.id}>
                            归入：{ch.title}
                          </option>
                        ))}
                      </select>
                    )}

                    {project.type === 'novel' && (
                      <button
                        onClick={() =>
                          onUpdateDoc(doc.id, {
                            kind: isChapter ? 'scene' : 'chapter',
                            parent_id: isChapter ? doc.parent_id : null,
                          })
                        }
                        title={isChapter ? '转为普通片段' : '设为章节分组'}
                        className={`text-[11px] px-2 py-0.5 rounded-lg border ${theme.border} ${theme.textMuted} ${theme.bgHover}`}
                      >
                        {isChapter ? '分组' : '片段'}
                      </button>
                    )}

                    <select
                      value={doc.status}
                      onChange={(e) => onUpdateDoc(doc.id, { status: e.target.value as DocumentStatus })}
                      className={`text-[11px] font-medium px-2 py-0.5 rounded-full border-none outline-none cursor-pointer ${STATUS_BADGE[doc.status]}`}
                    >
                      <option value="draft">草稿</option>
                      <option value="revising">修改中</option>
                      <option value="final">定稿</option>
                    </select>

                    <button
                      onClick={() => onMoveDoc(doc.id, 'up')}
                      title="上移"
                      className={`p-1 rounded ${theme.bgHover} ${theme.textMuted}`}
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => onMoveDoc(doc.id, 'down')}
                      title="下移"
                      className={`p-1 rounded ${theme.bgHover} ${theme.textMuted}`}
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>

                    <button
                      onClick={() => onOpenDoc(doc.id)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-medium flex items-center gap-1 ${theme.accentSoft} hover:opacity-90 transition`}
                    >
                      <PenTool className="w-3 h-3" /> 写作
                    </button>
                  </div>
                </div>

                <textarea
                  rows={2}
                  value={doc.synopsis}
                  onChange={(e) => onUpdateDoc(doc.id, { synopsis: e.target.value })}
                  placeholder="写下这一段的情节梗概或结构说明…"
                  className={`w-full text-xs leading-relaxed bg-transparent border rounded-lg p-2 outline-none resize-none ${theme.border} ${theme.textSecondary}`}
                />

                {doc.target_words > 0 && (
                  <div className="mt-2 flex items-center gap-2">
                    <div className="flex-1 h-1 rounded-full bg-black/10 dark:bg-white/10 overflow-hidden">
                      <div className="h-full bg-amber-600 rounded-full" style={{ width: `${pct}%` }} />
                    </div>
                    <span className={`text-[10px] tabular-nums ${theme.textMuted}`}>
                      {doc.word_count.toLocaleString()} / {doc.target_words.toLocaleString()} ({pct}%)
                    </span>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
