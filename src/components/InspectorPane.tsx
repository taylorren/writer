import React, { useState } from 'react';
import {
  Library,
  ClipboardCheck,
  Plus,
  Check,
  AlertCircle,
  StickyNote,
  FileWarning,
  RefreshCw,
} from 'lucide-react';
import type { DocumentItem, EntityCategory, Project, StoryEntity } from '../types';
import type { ThemeTokens } from '../theme';
import { checkEntityUsage, extractEmbeddedNotes } from '../utils/ideaChecks';

const CATEGORY_LABELS: Record<EntityCategory, string> = {
  character: '人物',
  location: '地点',
  item: '道具',
  lore: '设定',
  research: '资料',
  thread: '线索',
};

interface InspectorPaneProps {
  project: Project;
  documents: DocumentItem[];
  entities: StoryEntity[];
  activeTab: 'ref' | 'checks';
  setActiveTab: (tab: 'ref' | 'checks') => void;
  checksRunAt: number | null;
  onRunChecks: () => void;
  onJumpToDoc: (docId: string) => void;
  onOpenBible: () => void;
  onCreateEntity: (data: {
    category: EntityCategory;
    name: string;
    summary: string;
    details: Record<string, string>;
    tags: string;
  }) => Promise<void>;
  onUpdateEntity: (id: string, data: { summary?: string }) => Promise<void>;
  theme: ThemeTokens;
}

export const InspectorPane: React.FC<InspectorPaneProps> = ({
  project,
  documents,
  entities,
  activeTab,
  setActiveTab,
  checksRunAt,
  onRunChecks,
  onJumpToDoc,
  onOpenBible,
  onCreateEntity,
  onUpdateEntity,
  theme,
}) => {
  const [refQuery, setRefQuery] = useState('');
  const [newIdeaOpen, setNewIdeaOpen] = useState(false);
  const [ideaName, setIdeaName] = useState('');
  const [ideaCat, setIdeaCat] = useState<EntityCategory>(project.type === 'article' ? 'research' : 'thread');
  const [ideaSummary, setIdeaSummary] = useState('');
  const [editingEntityId, setEditingEntityId] = useState<string | null>(null);
  const [editingSummary, setEditingSummary] = useState('');

  const filteredEntities = entities.filter((e) => {
    if (!refQuery.trim()) return true;
    const q = refQuery.toLowerCase();
    return e.name.toLowerCase().includes(q) || e.summary.toLowerCase().includes(q);
  });

  const unlinkedEntities =
    checksRunAt !== null
      ? entities
          .map((e) => ({ entity: e, check: checkEntityUsage(e, documents) }))
          .filter((item) => item.check.needsAttention)
      : [];
  const embeddedNotes = checksRunAt !== null ? extractEmbeddedNotes(documents) : [];
  const emptyDocs =
    checksRunAt !== null
      ? documents.filter((d) => (d.kind === 'scene' || d.kind === 'section') && d.word_count === 0)
      : [];

  return (
    <aside className={`w-76 shrink-0 border-l flex flex-col ${theme.bgPanel} ${theme.border}`}>
      {/* Right Panel Tabs: Reference & Checks */}
      <div className={`grid grid-cols-2 border-b ${theme.border}`}>
        <button
          onClick={() => setActiveTab('ref')}
          className={`py-2.5 flex items-center justify-center gap-1.5 text-xs font-medium border-b-2 transition ${
            activeTab === 'ref' ? `border-current ${theme.textPrimary}` : `border-transparent ${theme.textMuted}`
          }`}
        >
          <Library className="w-3.5 h-3.5" /> 参考资料
        </button>
        <button
          onClick={() => setActiveTab('checks')}
          className={`py-2.5 flex items-center justify-center gap-1.5 text-xs font-medium border-b-2 transition ${
            activeTab === 'checks' ? `border-current ${theme.textPrimary}` : `border-transparent ${theme.textMuted}`
          }`}
        >
          <ClipboardCheck className="w-3.5 h-3.5" /> 检查提醒
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {activeTab === 'ref' && (
          <div className="space-y-3">
            <div className="flex items-center gap-1.5">
              <input
                value={refQuery}
                onChange={(e) => setRefQuery(e.target.value)}
                placeholder="搜索灵感、人物、设定…"
                className={`flex-1 px-2.5 py-1.5 rounded-lg border text-xs outline-none ${theme.inputBg} ${theme.border} ${theme.textPrimary}`}
              />
              <button
                onClick={() => setNewIdeaOpen(!newIdeaOpen)}
                title="快速添加灵感或设定"
                className={`p-1.5 rounded-lg ${theme.accentSoft} hover:opacity-90 transition`}
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>

            {newIdeaOpen && (
              <div className={`p-2.5 rounded-xl border space-y-2 ${theme.bgElevated} ${theme.border}`}>
                <select
                  value={ideaCat}
                  onChange={(e) => setIdeaCat(e.target.value as EntityCategory)}
                  className={`w-full px-2 py-1 rounded border text-[11px] outline-none ${theme.inputBg} ${theme.border} ${theme.textPrimary}`}
                >
                  <option value="thread">{project.type === 'article' ? '核心论点 / 灵感' : '剧情线索 / 灵感'}</option>
                  <option value="character">{project.type === 'article' ? '人物' : '人物角色'}</option>
                  <option value="location">地点场景</option>
                  <option value="item">道具物品</option>
                  <option value="lore">世界观 / 设定</option>
                  <option value="research">参考资料</option>
                </select>
                <input
                  value={ideaName}
                  onChange={(e) => setIdeaName(e.target.value)}
                  placeholder="标题或灵感名…"
                  className={`w-full px-2 py-1 rounded border text-xs outline-none ${theme.inputBg} ${theme.border} ${theme.textPrimary}`}
                />
                <textarea
                  rows={2}
                  value={ideaSummary}
                  onChange={(e) => setIdeaSummary(e.target.value)}
                  placeholder="具体细节…"
                  className={`w-full px-2 py-1 rounded border text-[11px] outline-none resize-none ${theme.inputBg} ${theme.border} ${theme.textPrimary}`}
                />
                <div className="flex justify-end gap-1.5">
                  <button
                    onClick={() => setNewIdeaOpen(false)}
                    className={`px-2 py-1 rounded text-[11px] ${theme.textMuted} ${theme.bgHover}`}
                  >
                    取消
                  </button>
                  <button
                    disabled={!ideaName.trim()}
                    onClick={async () => {
                      await onCreateEntity({
                        category: ideaCat,
                        name: ideaName.trim(),
                        summary: ideaSummary.trim(),
                        details: {},
                        tags: '灵感',
                      });
                      setIdeaName('');
                      setIdeaSummary('');
                      setNewIdeaOpen(false);
                    }}
                    className={`px-2.5 py-1 rounded text-[11px] font-medium disabled:opacity-40 ${theme.accent}`}
                  >
                    保存
                  </button>
                </div>
              </div>
            )}

            {filteredEntities.length === 0 ? (
              <p className={`text-xs ${theme.textMuted}`}>暂无匹配的参考条目。</p>
            ) : (
              <div className="space-y-2.5">
                {filteredEntities.map((entity) => {
                  const isEditing = editingEntityId === entity.id;
                  return (
                    <div key={entity.id} className={`p-3 rounded-xl border ${theme.bgElevated} ${theme.border}`}>
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <span className={`font-semibold text-xs ${theme.textPrimary}`}>{entity.name}</span>
                        <span className={`text-[10px] px-1.5 py-0.5 rounded ${theme.accentSoft}`}>
                          {CATEGORY_LABELS[entity.category]}
                        </span>
                      </div>
                      {isEditing ? (
                        <div className="space-y-1.5 mt-1.5">
                          <textarea
                            rows={2}
                            value={editingSummary}
                            onChange={(e) => setEditingSummary(e.target.value)}
                            className={`w-full px-2 py-1 rounded border text-[11px] outline-none resize-none ${theme.inputBg} ${theme.border} ${theme.textPrimary}`}
                          />
                          <div className="flex justify-end gap-1">
                            <button
                              onClick={() => setEditingEntityId(null)}
                              className={`px-2 py-0.5 rounded text-[10px] ${theme.textMuted}`}
                            >
                              取消
                            </button>
                            <button
                              onClick={async () => {
                                await onUpdateEntity(entity.id, { summary: editingSummary });
                                setEditingEntityId(null);
                              }}
                              className="px-2 py-0.5 rounded text-[10px] bg-emerald-600 text-white flex items-center gap-0.5"
                            >
                              <Check className="w-2.5 h-2.5" /> 保存
                            </button>
                          </div>
                        </div>
                      ) : (
                        <p
                          onClick={() => {
                            setEditingEntityId(entity.id);
                            setEditingSummary(entity.summary || '');
                          }}
                          title="点击直接补充或修改细节"
                          className={`text-[11px] leading-relaxed cursor-pointer hover:opacity-80 ${
                            entity.summary ? theme.textSecondary : theme.textMuted
                          }`}
                        >
                          {entity.summary || '点击补充细节…'}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {activeTab === 'checks' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <p className={`text-xs ${theme.textSecondary}`}>
                按需检查尚未写入正文的灵感、文中批注和空白章节。
              </p>
              <button
                onClick={onRunChecks}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1 shrink-0 ${theme.accent}`}
              >
                <RefreshCw className="w-3 h-3" />
                {checksRunAt === null ? '开始检查' : '重新检查'}
              </button>
            </div>

            {checksRunAt === null ? (
              <div className={`p-4 rounded-xl border border-dashed text-center ${theme.border}`}>
                <p className={`text-xs ${theme.textMuted}`}>
                  点击<strong>开始检查</strong>，随时排查遗漏的灵感或未处理的文中批注。
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {/* 1. Forgotten / Unlinked Ideas */}
                <section className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className={`text-[11px] font-semibold uppercase tracking-wider flex items-center gap-1 ${theme.textMuted}`}>
                      <AlertCircle className="w-3.5 h-3.5 text-amber-500" />
                      灵感与设定 ({unlinkedEntities.length})
                    </span>
                    {unlinkedEntities.length > 0 && (
                      <button onClick={onOpenBible} className="text-[11px] underline opacity-80 hover:opacity-100">
                        查看设定集
                      </button>
                    )}
                  </div>
                  {unlinkedEntities.length === 0 ? (
                    <p className={`text-xs ${theme.textMuted}`}>所有设定集条目均已写入正文且细节完整。</p>
                  ) : (
                    <div className="space-y-1.5">
                      {unlinkedEntities.map(({ entity, check }) => (
                        <div key={entity.id} className={`p-2.5 rounded-lg border ${theme.bgElevated} ${theme.border}`}>
                          <div className={`text-xs font-medium ${theme.textPrimary}`}>{entity.name}</div>
                          <div className="flex flex-wrap gap-1 mt-1">
                            {check.isUnused && (
                              <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-600 dark:text-amber-400">
                                尚未写入正文
                              </span>
                            )}
                            {check.needsDetails && (
                              <span className="text-[10px] px-1.5 py-0.5 rounded bg-sky-500/15 text-sky-600 dark:text-sky-400">
                                待补充细节
                              </span>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </section>

                {/* 2. Embedded Manuscript Notes */}
                <section className="space-y-2">
                  <span className={`text-[11px] font-semibold uppercase tracking-wider flex items-center gap-1 ${theme.textMuted}`}>
                    <StickyNote className="w-3.5 h-3.5 text-sky-500" />
                    文中批注 ({embeddedNotes.length})
                  </span>
                  {embeddedNotes.length === 0 ? (
                    <p className={`text-xs ${theme.textMuted}`}>暂无未处理的 [[note: …]] 批注。</p>
                  ) : (
                    <div className="space-y-1.5">
                      {embeddedNotes.map((n, idx) => (
                        <button
                          key={`${n.docId}-${idx}`}
                          onClick={() => onJumpToDoc(n.docId)}
                          className={`w-full text-left p-2.5 rounded-lg border ${theme.bgElevated} ${theme.border} ${theme.bgHover} transition`}
                        >
                          <div className={`text-[10px] font-semibold ${theme.textMuted}`}>{n.docTitle}</div>
                          <div className={`text-xs mt-0.5 ${theme.textPrimary}`}>{n.noteText}</div>
                        </button>
                      ))}
                    </div>
                  )}
                </section>

                {/* 3. Empty Draft Scenes */}
                <section className="space-y-2">
                  <span className={`text-[11px] font-semibold uppercase tracking-wider flex items-center gap-1 ${theme.textMuted}`}>
                    <FileWarning className="w-3.5 h-3.5 text-orange-500" />
                    空白场景 / 段落 ({emptyDocs.length})
                  </span>
                  {emptyDocs.length === 0 ? (
                    <p className={`text-xs ${theme.textMuted}`}>所有场景与段落均已动笔。</p>
                  ) : (
                    <div className="space-y-1">
                      {emptyDocs.map((d) => (
                        <button
                          key={d.id}
                          onClick={() => onJumpToDoc(d.id)}
                          className={`w-full text-left px-2.5 py-1.5 rounded-lg border text-xs ${theme.bgElevated} ${theme.border} ${theme.bgHover} transition`}
                        >
                          {d.title}
                        </button>
                      ))}
                    </div>
                  )}
                </section>
              </div>
            )}
          </div>
        )}
      </div>
    </aside>
  );
};
