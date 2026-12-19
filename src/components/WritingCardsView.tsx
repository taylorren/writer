import React, { useState } from 'react';
import { PenTool, Plus, X, ArrowLeft, ArrowRight, Layers } from 'lucide-react';
import type { DocumentItem, DocumentStatus } from '../types';
import type { ThemeTokens } from '../theme';

interface WritingCardsViewProps {
  documents: DocumentItem[];
  activeDocId: string | null;
  deckIds: string[];
  onOpenDoc: (id: string) => void;
  onAddToDeck: (id: string) => void;
  onAddAllToDeck: () => void;
  onRemoveFromDeck: (id: string) => void;
  onMoveDeckItem: (id: string, dir: 'left' | 'right') => void;
  onCreateScene: () => void;
  theme: ThemeTokens;
}

const STATUS_BADGE: Record<DocumentStatus, { label: string; cls: string }> = {
  draft: { label: '草稿', cls: 'bg-amber-500/15 text-amber-600 dark:text-amber-400' },
  revising: { label: '修改中', cls: 'bg-sky-500/15 text-sky-600 dark:text-sky-400' },
  final: { label: '定稿', cls: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400' },
};

export const WritingCardsView: React.FC<WritingCardsViewProps> = ({
  documents,
  activeDocId,
  deckIds,
  onOpenDoc,
  onAddToDeck,
  onAddAllToDeck,
  onRemoveFromDeck,
  onMoveDeckItem,
  onCreateScene,
  theme,
}) => {
  const [pickerOpen, setPickerOpen] = useState(false);

  const docMap = new Map(documents.map((d) => [d.id, d]));
  const deckDocs = deckIds.map((id) => docMap.get(id)).filter((d): d is DocumentItem => Boolean(d));
  const availableDocs = documents.filter((d) => d.kind !== 'note' && !deckIds.includes(d.id));

  return (
    <div className={`flex-1 overflow-y-auto p-6 sm:p-8 ${theme.bgApp}`}>
      <div className="max-w-6xl mx-auto">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
          <div>
            <h1 className={`font-editorial text-2xl font-semibold flex items-center gap-2 ${theme.textPrimary}`}>
              <Layers className="w-5 h-5 opacity-75" />
              写作卡片工作台
            </h1>
            <p className={`text-sm mt-0.5 ${theme.textMuted}`}>
              按你当前写作、跳写和修改的节奏自由排布卡片，不影响正文目录的故事顺序。
            </p>
          </div>

          <div className="flex items-center gap-2 relative">
            {availableDocs.length > 0 && (
              <button
                onClick={onAddAllToDeck}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium border ${theme.border} ${theme.bgElevated} ${theme.textSecondary} ${theme.bgHover}`}
              >
                导入全部章节
              </button>
            )}

            <button
              onClick={() => setPickerOpen(!pickerOpen)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium border ${theme.border} ${theme.bgElevated} ${theme.textPrimary} ${theme.bgHover}`}
            >
              + 从目录选择
            </button>

            <button
              onClick={onCreateScene}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 ${theme.accent}`}
            >
              <Plus className="w-3.5 h-3.5" /> 新建片段
            </button>

            {pickerOpen && (
              <div
                className={`absolute right-0 top-10 w-64 max-h-64 overflow-y-auto rounded-xl border shadow-xl z-40 py-1 ${theme.bgElevated} ${theme.border}`}
              >
                {availableDocs.length === 0 ? (
                  <div className={`px-3 py-2 text-xs ${theme.textMuted}`}>全部章节都已在卡片中</div>
                ) : (
                  availableDocs.map((d) => (
                    <button
                      key={d.id}
                      onClick={() => {
                        onAddToDeck(d.id);
                        setPickerOpen(false);
                      }}
                      className={`w-full px-3 py-1.5 text-left text-xs flex items-center justify-between ${theme.textPrimary} ${theme.bgHover}`}
                    >
                      <span className="truncate">{d.title}</span>
                      <span className={`text-[10px] ${theme.textMuted} shrink-0 ml-2`}>{d.word_count} 字</span>
                    </button>
                  ))
                )}
              </div>
            )}
          </div>
        </div>

        {deckDocs.length === 0 ? (
          <div className={`rounded-2xl border border-dashed p-12 text-center ${theme.border}`}>
            <p className={`text-sm font-medium ${theme.textSecondary}`}>写作卡片区还是空的。</p>
            <p className={`text-xs mt-1 mb-4 ${theme.textMuted}`}>
              可以把你正在来回跳写的几场戏加入这里，或者直接点击导入全部章节。
            </p>
            <div className="flex items-center justify-center gap-2">
              {availableDocs.length > 0 && (
                <button
                  onClick={onAddAllToDeck}
                  className={`px-3.5 py-2 rounded-lg text-xs font-medium ${theme.accent}`}
                >
                  导入全部章节 ({availableDocs.length})
                </button>
              )}
              <button
                onClick={onCreateScene}
                className={`px-3.5 py-2 rounded-lg text-xs font-medium border ${theme.border} ${theme.bgElevated} ${theme.textPrimary} ${theme.bgHover}`}
              >
                新建第一场戏
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {deckDocs.map((doc, idx) => {
              const isActive = doc.id === activeDocId;
              const statusInfo = STATUS_BADGE[doc.status] || STATUS_BADGE.draft;
              const excerpt = doc.content?.trim() || doc.synopsis?.trim() || '暂无正文内容…';

              return (
                <div
                  key={doc.id}
                  className={`rounded-xl border p-4 flex flex-col justify-between transition shadow-xs ${
                    isActive ? `${theme.bgElevated} border-amber-600/60` : `${theme.bgElevated} ${theme.border}`
                  }`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-2 mb-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className={`text-[11px] font-mono-code font-semibold px-1.5 py-0.5 rounded ${theme.bgPanel} ${theme.textMuted}`}>
                          #{idx + 1}
                        </span>
                        <h3 className={`font-semibold text-sm truncate ${theme.textPrimary}`}>{doc.title}</h3>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <span className={`text-[10px] font-medium px-2 py-0.5 rounded-full ${statusInfo.cls}`}>
                          {statusInfo.label}
                        </span>
                        <button
                          onClick={() => onRemoveFromDeck(doc.id)}
                          title="从写作卡片移出（不会删除正文）"
                          className={`p-1 rounded ${theme.textMuted} hover:text-red-500 transition`}
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <p className={`text-xs leading-relaxed line-clamp-4 min-h-[4.5rem] ${theme.textSecondary}`}>
                      {excerpt}
                    </p>
                  </div>

                  <div className="mt-4 pt-3 border-t border-black/5 dark:border-white/5 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1">
                      <span className={`text-[11px] tabular-nums mr-1 ${theme.textMuted}`}>
                        {doc.word_count.toLocaleString()} 字
                      </span>
                      <button
                        onClick={() => onMoveDeckItem(doc.id, 'left')}
                        disabled={idx === 0}
                        title="前移"
                        className={`p-1 rounded ${theme.bgHover} ${theme.textMuted} disabled:opacity-25`}
                      >
                        <ArrowLeft className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => onMoveDeckItem(doc.id, 'right')}
                        disabled={idx === deckDocs.length - 1}
                        title="后移"
                        className={`p-1 rounded ${theme.bgHover} ${theme.textMuted} disabled:opacity-25`}
                      >
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <button
                      onClick={() => onOpenDoc(doc.id)}
                      className={`px-3 py-1 rounded-lg text-xs font-medium flex items-center gap-1 ${theme.accentSoft} hover:opacity-90 transition`}
                    >
                      <PenTool className="w-3 h-3" /> 进入写作
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
