import React, { useState } from 'react';
import {
  ChevronRight,
  ChevronDown,
  Plus,
  Trash2,
  ArrowUp,
  ArrowDown,
  FolderOpen,
  FileText,
  StickyNote,
  Download,
} from 'lucide-react';
import type { DocumentItem, DocumentKind, Project } from '../types';
import type { ThemeTokens } from '../theme';
import { extractEmbeddedNotes } from '../utils/ideaChecks';

interface BinderSidebarProps {
  project: Project;
  documents: DocumentItem[];
  activeDocId: string | null;
  onSelectDoc: (id: string) => void;
  onJumpToNote: (docId: string, start: number, end: number) => void;
  onCreateDoc: (kind: DocumentKind, parentId?: string | null) => void;
  onDeleteDoc: (id: string) => void;
  onMoveDoc: (id: string, direction: 'up' | 'down') => void;
  onOpenExportModal: () => void;
  todayWords: number;
  yesterdayWords: number;
  recentSessions: Array<{ date: string; words: number }>;
  theme: ThemeTokens;
}

const STATUS_DOT: Record<string, string> = {
  draft: 'bg-amber-500/80',
  revising: 'bg-sky-500/80',
  final: 'bg-emerald-500/80',
};

export const BinderSidebar: React.FC<BinderSidebarProps> = ({
  project,
  documents,
  activeDocId,
  onSelectDoc,
  onJumpToNote,
  onCreateDoc,
  onDeleteDoc,
  onMoveDoc,
  onOpenExportModal,
  todayWords,
  yesterdayWords,
  recentSessions,
  theme,
}) => {
  const [collapsedChapters, setCollapsedChapters] = useState<Record<string, boolean>>({});
  const [notesPaneOpen, setNotesPaneOpen] = useState(true);

  const activeDoc = documents.find((d) => d.id === activeDocId) ?? null;
  const activeNotes = activeDoc ? extractEmbeddedNotes([activeDoc]) : [];

  const totalWords = documents.reduce((acc, d) => acc + (d.word_count || 0), 0);
  const projectPct = project.target_words > 0 ? Math.min(100, Math.round((totalWords / project.target_words) * 100)) : 0;
  const dailyPct = project.daily_goal > 0 ? Math.min(100, Math.round((todayWords / project.daily_goal) * 100)) : 0;

  const topLevelDocs = documents.filter((d) => !d.parent_id && d.kind !== 'note');
  const noteDocs = documents.filter((d) => d.kind === 'note');
  const childrenMap = new Map<string, DocumentItem[]>();
  for (const d of documents) {
    if (d.parent_id) {
      const list = childrenMap.get(d.parent_id) ?? [];
      list.push(d);
      childrenMap.set(d.parent_id, list);
    }
  }

  const toggleCollapse = (id: string) => {
    setCollapsedChapters((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const renderDocRow = (doc: DocumentItem, isChild = false) => {
    const children = childrenMap.get(doc.id) ?? [];
    const isChapter = doc.kind === 'chapter';
    const isCollapsed = !!collapsedChapters[doc.id];
    const isActive = doc.id === activeDocId;
    const chapterWords = isChapter
      ? doc.word_count + children.reduce((s, c) => s + (c.word_count || 0), 0)
      : doc.word_count;

    return (
      <div key={doc.id}>
        <div
          onClick={() => onSelectDoc(doc.id)}
          className={`group flex items-center justify-between gap-1.5 px-2 py-1.5 rounded-lg cursor-pointer text-sm transition ${
            isChild ? 'pl-6' : ''
          } ${isActive ? theme.bgActive : theme.bgHover}`}
        >
          <div className="flex items-center gap-1.5 min-w-0">
            {isChapter ? (
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  toggleCollapse(doc.id);
                }}
                className={`p-0.5 rounded ${theme.textMuted}`}
              >
                {isCollapsed ? <ChevronRight className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
              </button>
            ) : (
              <span className={`w-2 h-2 rounded-full shrink-0 ml-1 mr-0.5 ${STATUS_DOT[doc.status] || STATUS_DOT.draft}`} />
            )}

            {isChapter ? (
              <FolderOpen className={`w-3.5 h-3.5 shrink-0 ${theme.textSecondary}`} />
            ) : doc.kind === 'note' ? (
              <StickyNote className={`w-3.5 h-3.5 shrink-0 ${theme.textMuted}`} />
            ) : (
              <FileText className={`w-3.5 h-3.5 shrink-0 ${theme.textMuted}`} />
            )}

            <span
              className={`truncate ${isChapter ? 'font-medium' : ''} ${
                isActive ? theme.textPrimary : theme.textSecondary
              }`}
            >
              {doc.title}
            </span>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <span className={`text-[11px] tabular-nums ${theme.textMuted} group-hover:hidden`}>
              {chapterWords > 0 ? chapterWords.toLocaleString() : '—'}
            </span>
            <div className="hidden group-hover:flex items-center gap-0.5">
              {isChapter && (
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    onCreateDoc('scene', doc.id);
                  }}
                  title="新建场景"
                  className={`p-0.5 rounded ${theme.textMuted} hover:text-current`}
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              )}
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  onMoveDoc(doc.id, 'up');
                }}
                title="上移"
                className={`p-0.5 rounded ${theme.textMuted} hover:text-current`}
              >
                <ArrowUp className="w-3 h-3" />
              </button>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  onMoveDoc(doc.id, 'down');
                }}
                title="下移"
                className={`p-0.5 rounded ${theme.textMuted} hover:text-current`}
              >
                <ArrowDown className="w-3 h-3" />
              </button>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  if (confirm(`确定要删除“${doc.title}”吗？`)) onDeleteDoc(doc.id);
                }}
                title="删除"
                className="p-0.5 rounded text-red-500/70 hover:text-red-500"
              >
                <Trash2 className="w-3 h-3" />
              </button>
            </div>
          </div>
        </div>

        {isChapter && !isCollapsed && children.length > 0 && (
          <div className="mt-0.5 space-y-0.5">
            {children.map((child) => renderDocRow(child, true))}
          </div>
        )}
      </div>
    );
  };

  return (
    <aside className={`w-68 shrink-0 border-r flex flex-col ${theme.bgPanel} ${theme.border} select-none`}>
      {/* Manuscript / Sections Header */}
      <div className="px-3 pt-3 pb-2 flex items-center justify-between">
        <span className={`text-[11px] font-semibold uppercase tracking-wider ${theme.textMuted}`}>
          {project.type === 'novel' ? '写作区文档' : '文章段落'}
        </span>
        <div className="flex items-center gap-1.5">
          <button
            onClick={onOpenExportModal}
            title="选择全部或指定章节导出为 Markdown (.md) 或 PDF"
            className={`px-2 py-0.5 rounded text-[11px] font-semibold flex items-center gap-1 shadow-xs ${theme.accent} hover:opacity-90 transition cursor-pointer`}
          >
            <Download className="w-3 h-3" /> 导出
          </button>
          <button
            onClick={() => onCreateDoc(project.type === 'article' ? 'section' : 'scene', null)}
            title="随时新建一篇自由写作文档"
            className={`px-2 py-0.5 rounded text-[11px] font-medium flex items-center gap-1 ${theme.accentSoft} hover:opacity-90 transition cursor-pointer`}
          >
            <Plus className="w-3 h-3" /> 新建片段
          </button>
        </div>
      </div>

      {/* Document Tree (Top Pane) */}
      <div className="flex-1 min-h-0 overflow-y-auto px-2 space-y-0.5 pb-4">
        {topLevelDocs.map((doc) => renderDocRow(doc, false))}

        {/* Scratchpad / Notes section */}
        <div className="pt-4">
          <div className="px-1 pb-1.5 flex items-center justify-between">
            <span className={`text-[11px] font-semibold uppercase tracking-wider ${theme.textMuted}`}>
              随手笔记
            </span>
            <button
              onClick={() => onCreateDoc('note', null)}
              title="新建随手笔记"
              className={`p-1 rounded ${theme.bgHover} ${theme.textSecondary}`}
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="space-y-0.5">
            {noteDocs.length === 0 ? (
              <div className={`px-2 py-1.5 text-xs ${theme.textMuted}`}>暂无随手笔记。</div>
            ) : (
              noteDocs.map((n) => renderDocRow(n, false))
            )}
          </div>
        </div>
      </div>

      {/* Embedded Notes Pane (Bottom IDE-style Pane) */}
      <div className={`border-t ${theme.border} flex flex-col shrink-0`}>
        <button
          onClick={() => setNotesPaneOpen(!notesPaneOpen)}
          className={`px-3 py-2 flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider ${theme.textMuted} ${theme.bgHover} transition`}
        >
          <span className="flex items-center gap-1.5">
            {notesPaneOpen ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
            文中批注 ({activeNotes.length})
          </span>
          {activeDoc && <span className="text-[10px] font-normal truncate max-w-[100px]">{activeDoc.title}</span>}
        </button>

        {notesPaneOpen && (
          <div className="max-h-48 overflow-y-auto px-2 pb-2 space-y-1">
            {activeNotes.length === 0 ? (
              <div className={`px-2 py-1.5 text-[11px] ${theme.textMuted}`}>
                当前文档暂无 [[note: …]] 批注
              </div>
            ) : (
              activeNotes.map((n, idx) => (
                <button
                  key={`${n.start}-${idx}`}
                  onClick={() => onJumpToNote(n.docId, n.start, n.end)}
                  className={`w-full text-left px-2 py-1.5 rounded-lg border text-[11px] leading-snug transition ${theme.bgElevated} ${theme.border} ${theme.bgHover}`}
                >
                  <div className={`text-[10px] font-mono-code font-semibold mb-0.5 ${theme.textMuted}`}>
                    第 {n.paraNum} 段
                  </div>
                  <div className={`line-clamp-2 ${theme.textSecondary}`}>{n.noteText}</div>
                </button>
              ))
            )}
          </div>
        )}
      </div>

      {/* Footer Word Goals */}
      <div className={`p-3 border-t ${theme.border} space-y-2.5`}>
        <div>
          <div className="flex justify-between text-[11px] mb-1">
            <span className={theme.textMuted}>今日字数</span>
            <span className={`font-medium tabular-nums ${theme.textSecondary}`}>
              {todayWords.toLocaleString()} / {project.daily_goal.toLocaleString()}
            </span>
          </div>
          <div className="h-1.5 rounded-full bg-black/10 dark:bg-white/10 overflow-hidden">
            <div
              className="h-full rounded-full bg-emerald-600 transition-all duration-300"
              style={{ width: `${dailyPct}%` }}
            />
          </div>
          <div className="flex items-center justify-between text-[10px] mt-1.5">
            <span className={theme.textMuted}>昨日：{yesterdayWords.toLocaleString()} 字</span>
            {recentSessions.length > 0 && (
              <div className="flex items-end gap-0.5 h-3" title="近 7 天写作趋势">
                {recentSessions.map((s) => {
                  const hPct = project.daily_goal > 0 ? Math.min(100, Math.round((s.words / project.daily_goal) * 100)) : 0;
                  return (
                    <span
                      key={s.date}
                      title={`${s.date}: ${s.words.toLocaleString()} 字`}
                      className={`w-1.5 rounded-xs ${s.words > 0 ? 'bg-emerald-500/80' : 'bg-black/15 dark:bg-white/15'}`}
                      style={{ height: `${Math.max(20, hPct)}%` }}
                    />
                  );
                })}
              </div>
            )}
          </div>
        </div>

        <div>
          <div className="flex justify-between text-[11px] mb-1">
            <span className={theme.textMuted}>总进度</span>
            <span className={`font-medium tabular-nums ${theme.textSecondary}`}>
              {totalWords.toLocaleString()} / {project.target_words.toLocaleString()} ({projectPct}%)
            </span>
          </div>
          <div className="h-1.5 rounded-full bg-black/10 dark:bg-white/10 overflow-hidden">
            <div
              className="h-full rounded-full bg-amber-600 transition-all duration-300"
              style={{ width: `${projectPct}%` }}
            />
          </div>
        </div>
      </div>
    </aside>
  );
};
