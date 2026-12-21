import React, { useState, useMemo, useEffect } from 'react';
import {
  Edit3,
  Trash2,
  ArrowUp,
  ArrowDown,
  Copy,
  Check,
  BookOpen,
  ExternalLink,
  Tag,
} from 'lucide-react';
import type { DocumentItem, EntityCategory, StoryEntity } from '../types';
import type { ThemeTokens } from '../theme';
import { checkEntityUsage } from '../utils/ideaChecks';

interface StoryBibleWikiViewProps {
  entities: StoryEntity[];
  allEntities: StoryEntity[];
  documents: DocumentItem[];
  fieldLabels: Record<string, string>;
  canReorder: boolean;
  copiedId: string | null;
  onCopyImage: (entityId: string, name: string, url: string) => void;
  onEdit: (entity: StoryEntity) => void;
  onDelete: (id: string) => Promise<void>;
  onMove: (id: string, direction: 'up' | 'down') => Promise<void>;
  onOpenDoc: (docId: string) => void;
  onSelectCrossEntity: (category: EntityCategory, entityId: string) => void;
  selectedId: string | null;
  onSelectId: (id: string | null) => void;
  theme: ThemeTokens;
}

const SKIP_DETAIL_KEYS = new Set(['image', 'imageName', 'appearances', 'relations', 'group']);

const STATUS_STYLE: Record<string, string> = {
  已写透: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300',
  铺垫: 'bg-sky-500/15 text-sky-700 dark:text-sky-300',
  提及: 'bg-stone-500/15 text-stone-600 dark:text-stone-300',
};

function parseDetails(raw: string): Record<string, unknown> {
  try {
    const obj = JSON.parse(raw || '{}');
    return obj && typeof obj === 'object' ? obj : {};
  } catch {
    return {};
  }
}

function splitTags(tags: string): string[] {
  return (tags || '')
    .split(/[,，]/)
    .map((t) => t.trim())
    .filter(Boolean);
}

export const StoryBibleWikiView: React.FC<StoryBibleWikiViewProps> = ({
  entities,
  allEntities,
  documents,
  fieldLabels,
  canReorder,
  copiedId,
  onCopyImage,
  onEdit,
  onDelete,
  onMove,
  onOpenDoc,
  onSelectCrossEntity,
  selectedId,
  onSelectId,
  theme,
}) => {
  const [statusFilter, setStatusFilter] = useState<'all' | 'used' | 'unused'>('all');

  const entriesWithCheck = useMemo(
    () => entities.map((entity) => ({ entity, check: checkEntityUsage(entity, documents) })),
    [entities, documents]
  );

  const visibleEntries = useMemo(() => {
    if (statusFilter === 'used') return entriesWithCheck.filter((x) => !x.check.isUnused);
    if (statusFilter === 'unused') return entriesWithCheck.filter((x) => x.check.isUnused);
    return entriesWithCheck;
  }, [entriesWithCheck, statusFilter]);

  const usedCount = useMemo(
    () => entriesWithCheck.filter((x) => !x.check.isUnused).length,
    [entriesWithCheck]
  );
  const unusedCount = entriesWithCheck.length - usedCount;

  const activeEntry = useMemo(() => {
    if (selectedId) {
      const found = visibleEntries.find((x) => x.entity.id === selectedId);
      if (found) return found;
      const inFull = entriesWithCheck.find((x) => x.entity.id === selectedId);
      if (inFull) return inFull;
    }
    return visibleEntries[0] ?? null;
  }, [selectedId, visibleEntries, entriesWithCheck]);

  useEffect(() => {
    if (!activeEntry && visibleEntries.length > 0) {
      onSelectId(visibleEntries[0].entity.id);
    }
  }, [activeEntry, visibleEntries, onSelectId]);

  const relatedEntities = useMemo(() => {
    if (!activeEntry) return [];
    const currentTags = new Set(
      splitTags(activeEntry.entity.tags).filter((t) => !['塔罗牌', '小阿卡纳', '大阿卡纳', 'Outline.xlsx', 'AI构想'].includes(t))
    );
    if (currentTags.size === 0) return [];
    return allEntities
      .filter((other) => other.id !== activeEntry.entity.id)
      .filter((other) => splitTags(other.tags).some((t) => currentTags.has(t)))
      .slice(0, 8);
  }, [activeEntry, allEntities]);

  if (entities.length === 0) {
    return (
      <div className={`rounded-2xl border border-dashed p-10 text-center text-sm ${theme.border} ${theme.textMuted}`}>
        当前分类暂无匹配条目。
      </div>
    );
  }

  return (
    <div className="flex flex-col lg:flex-row gap-4 items-start">
      {/* Left compact Wiki directory */}
      <aside className={`w-full lg:w-72 shrink-0 rounded-2xl border overflow-hidden ${theme.bgElevated} ${theme.border}`}>
        <div className={`px-3 py-2.5 border-b flex items-center gap-1 ${theme.border} ${theme.bgPanel}`}>
          <button
            onClick={() => setStatusFilter('all')}
            className={`px-2 py-0.5 rounded-md text-[11px] font-medium transition ${
              statusFilter === 'all' ? theme.accentSoft : `${theme.textMuted} ${theme.bgHover}`
            }`}
          >
            全部 ({entriesWithCheck.length})
          </button>
          <button
            onClick={() => setStatusFilter('used')}
            className={`px-2 py-0.5 rounded-md text-[11px] font-medium transition ${
              statusFilter === 'used' ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300' : `${theme.textMuted} ${theme.bgHover}`
            }`}
          >
            已出场 ({usedCount})
          </button>
          <button
            onClick={() => setStatusFilter('unused')}
            className={`px-2 py-0.5 rounded-md text-[11px] font-medium transition ${
              statusFilter === 'unused' ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300' : `${theme.textMuted} ${theme.bgHover}`
            }`}
          >
            未写入 ({unusedCount})
          </button>
        </div>

        <div className="max-h-[68vh] overflow-y-auto divide-y divide-black/5 dark:divide-white/5">
          {visibleEntries.length === 0 ? (
            <div className={`p-4 text-xs text-center ${theme.textMuted}`}>该筛选下暂无条目</div>
          ) : (
            visibleEntries.map(({ entity, check }, idx) => {
              const isActive = activeEntry?.entity.id === entity.id;
              return (
                <button
                  key={entity.id}
                  onClick={() => onSelectId(entity.id)}
                  className={`w-full text-left px-3 py-2.5 flex items-center justify-between gap-2 transition ${
                    isActive ? theme.accentSoft : theme.bgHover
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                        check.isUnused ? 'bg-amber-400/80' : 'bg-emerald-500'
                      }`}
                    />
                    {canReorder && (
                      <span className={`text-[10px] font-mono-code opacity-50 shrink-0 ${theme.textMuted}`}>
                        #{idx + 1}
                      </span>
                    )}
                    <span className={`text-xs truncate ${isActive ? 'font-semibold' : 'font-medium'} ${theme.textPrimary}`}>
                      {entity.name}
                    </span>
                  </div>
                  {!check.isUnused && (
                    <span className="text-[10px] tabular-nums shrink-0 px-1.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
                      {check.mentionCount}场
                    </span>
                  )}
                </button>
              );
            })
          )}
        </div>
      </aside>

      {/* Right Wiki article page */}
      {activeEntry && (() => {
        const { entity, check } = activeEntry;
        const details = parseDetails(entity.details_json);
        const imageUrl = typeof details.image === 'string' ? details.image.trim() : '';
        const groupName = typeof details.group === 'string' ? details.group.trim() : '';
        const infoRows = Object.entries(details)
          .filter(([k, v]) => !SKIP_DETAIL_KEYS.has(k) && typeof v === 'string' && v.trim().length > 0)
          .map(([k, v]) => ({ key: k, label: fieldLabels[k] || k, value: (v as string).trim() }));
        const tags = splitTags(entity.tags);

        return (
          <article className={`flex-1 min-w-0 rounded-2xl border p-6 shadow-xs space-y-5 ${theme.bgElevated} ${theme.border}`}>
            {/* Header */}
            <div className={`pb-4 border-b flex flex-wrap items-start justify-between gap-3 ${theme.border}`}>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className={`font-editorial text-2xl font-semibold ${theme.textPrimary}`}>{entity.name}</h2>
                  {check.isUnused ? (
                    <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-600 dark:text-amber-400">
                      尚未写入正文
                    </span>
                  ) : (
                    <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                      出现于 {check.mentionCount} 场{check.isWikiCompiled ? ' ✓' : ''}
                    </span>
                  )}
                  {groupName && (
                    <span className={`text-[10px] px-2 py-0.5 rounded-full border ${theme.border} ${theme.textMuted}`}>
                      {groupName}
                    </span>
                  )}
                </div>
                {tags.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5 mt-2">
                    <Tag className={`w-3 h-3 ${theme.textMuted}`} />
                    {tags.map((t) => (
                      <span key={t} className={`text-[10px] px-2 py-0.5 rounded-full ${theme.bgPanel} ${theme.textSecondary}`}>
                        #{t}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex items-center gap-1 shrink-0">
                {canReorder && (
                  <>
                    <button
                      onClick={() => onMove(entity.id, 'up')}
                      title="上移"
                      className={`p-1.5 rounded-lg ${theme.bgHover} ${theme.textMuted}`}
                    >
                      <ArrowUp className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => onMove(entity.id, 'down')}
                      title="下移"
                      className={`p-1.5 rounded-lg ${theme.bgHover} ${theme.textMuted}`}
                    >
                      <ArrowDown className="w-4 h-4" />
                    </button>
                  </>
                )}
                <button
                  onClick={() => onEdit(entity)}
                  title="编辑条目"
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1 ${theme.bgPanel} ${theme.textSecondary} ${theme.bgHover}`}
                >
                  <Edit3 className="w-3.5 h-3.5" /> 编辑
                </button>
                <button
                  onClick={() => onDelete(entity.id)}
                  title="删除条目"
                  className={`p-1.5 rounded-lg ${theme.bgHover} text-red-500/80 hover:text-red-500`}
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Body + Infobox layout */}
            <div className="flex flex-col xl:flex-row gap-6 items-start">
              <div className="flex-1 min-w-0 space-y-5">
                {/* Summary */}
                <div className={`text-sm leading-relaxed whitespace-pre-line ${theme.textSecondary}`}>
                  {entity.summary.trim() ? entity.summary : <span className={theme.textMuted}>暂无摘要描述，点击右上角「编辑」补充。</span>}
                </div>

                {/* Appearances Wiki index */}
                <section className={`rounded-xl border p-4 ${theme.bgPanel} ${theme.border}`}>
                  <div className={`text-xs font-semibold flex items-center gap-1.5 mb-2.5 ${theme.textPrimary}`}>
                    <BookOpen className="w-3.5 h-3.5" />
                    正文出场索引（{check.mentionCount} 场）
                    {check.isWikiCompiled && (
                      <span className={`text-[10px] font-normal ml-1 ${theme.textMuted}`}>LLM Wiki 已编译</span>
                    )}
                  </div>
                  {check.appearances.length === 0 ? (
                    <p className={`text-xs ${theme.textMuted}`}>尚未在已写正文中出现。</p>
                  ) : (
                    <div className="space-y-1.5">
                      {check.appearances.map((app, idx) => (
                        <button
                          key={`${app.docId}-${idx}`}
                          onClick={() => onOpenDoc(app.docId)}
                          className={`w-full text-left px-3 py-2 rounded-lg border transition flex items-start justify-between gap-2 ${theme.bgElevated} ${theme.border} ${theme.bgHover}`}
                        >
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className={`text-xs font-semibold ${theme.textPrimary}`}>{app.docTitle}</span>
                              {app.status && (
                                <span
                                  className={`text-[10px] px-1.5 py-0.5 rounded-full font-medium ${
                                    STATUS_STYLE[app.status] || STATUS_STYLE['提及']
                                  }`}
                                >
                                  {app.status}
                                </span>
                              )}
                            </div>
                            {app.note && <p className={`text-[11px] mt-0.5 leading-relaxed ${theme.textMuted}`}>{app.note}</p>}
                          </div>
                          <ExternalLink className={`w-3.5 h-3.5 shrink-0 mt-0.5 ${theme.textMuted}`} />
                        </button>
                      ))}
                    </div>
                  )}
                </section>

                {/* Related Entries */}
                {relatedEntities.length > 0 && (
                  <section>
                    <div className={`text-[11px] font-semibold uppercase tracking-wider mb-2 ${theme.textMuted}`}>
                      相关词条
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {relatedEntities.map((rel) => (
                        <button
                          key={rel.id}
                          onClick={() => onSelectCrossEntity(rel.category, rel.id)}
                          className={`text-xs px-2.5 py-1 rounded-lg border transition ${theme.bgPanel} ${theme.border} ${theme.textSecondary} ${theme.bgHover}`}
                        >
                          {rel.name}
                        </button>
                      ))}
                    </div>
                  </section>
                )}
              </div>

              {/* Wikipedia-style Infobox */}
              {(imageUrl || infoRows.length > 0) && (
                <aside className={`w-full xl:w-64 shrink-0 rounded-xl border p-3.5 space-y-3 ${theme.bgPanel} ${theme.border}`}>
                  {imageUrl && (
                    <div className="space-y-2">
                      <img
                        src={imageUrl}
                        alt={entity.name}
                        className={`w-full max-h-80 object-contain rounded-lg border bg-black/5 dark:bg-white/5 ${theme.border}`}
                      />
                      <button
                        onClick={() => onCopyImage(entity.id, entity.name, imageUrl)}
                        className={`w-full px-2.5 py-1.5 rounded-lg text-[11px] font-medium flex items-center justify-center gap-1 border transition ${theme.border} ${theme.bgElevated} ${theme.textSecondary} ${theme.bgHover}`}
                      >
                        {copiedId === entity.id ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-emerald-500" /> 已复制 Markdown 图片
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" /> 复制插入图片代码
                          </>
                        )}
                      </button>
                    </div>
                  )}

                  {infoRows.length > 0 && (
                    <dl className="space-y-2 text-xs">
                      {infoRows.map((row) => (
                        <div key={row.key} className={`pt-2 border-t first:border-t-0 first:pt-0 ${theme.border}`}>
                          <dt className={`text-[10px] font-semibold mb-0.5 ${theme.textMuted}`}>{row.label}</dt>
                          <dd className={`leading-relaxed whitespace-pre-line ${theme.textPrimary}`}>{row.value}</dd>
                        </div>
                      ))}
                    </dl>
                  )}
                </aside>
              )}
            </div>
          </article>
        );
      })()}
    </div>
  );
};
