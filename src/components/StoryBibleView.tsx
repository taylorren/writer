import React, { useEffect, useState } from 'react';
import {
  Users,
  MapPin,
  Sparkles,
  GitBranch,
  BookMarked,
  Plus,
  Search,
  Trash2,
  Edit3,
  Check,
  X,
  Package,
  ImagePlus,
  Copy,
  ArrowUp,
  ArrowDown,
  LayoutGrid,
  Share2,
  BookOpen,
} from 'lucide-react';
import type { DocumentItem, EntityCategory, Project, StoryEntity } from '../types';
import type { ThemeTokens } from '../theme';
import { checkEntityUsage } from '../utils/ideaChecks';
import { api } from '../api';
import { CharacterRelationMap } from './CharacterRelationMap';
import { StoryBibleWikiView } from './StoryBibleWikiView';

interface StoryBibleViewProps {
  project: Project;
  documents: DocumentItem[];
  entities: StoryEntity[];
  activeCat: EntityCategory;
  setActiveCat: (cat: EntityCategory) => void;
  onCreateEntity: (data: {
    category: EntityCategory;
    name: string;
    summary: string;
    details: Record<string, string>;
    tags: string;
  }) => Promise<void>;
  onUpdateEntity: (
    id: string,
    data: {
      category?: EntityCategory;
      name?: string;
      summary?: string;
      details?: Record<string, unknown>;
      tags?: string;
    }
  ) => Promise<void>;
  onDeleteEntity: (id: string) => Promise<void>;
  onMoveEntity: (id: string, direction: 'up' | 'down') => Promise<void>;
  onOpenDoc: (docId: string) => void;
  theme: ThemeTokens;
}

const NOVEL_TABS: Array<{ id: EntityCategory; label: string; icon: React.ReactNode }> = [
  { id: 'character', label: '人物角色', icon: <Users className="w-4 h-4" /> },
  { id: 'location', label: '地点场景', icon: <MapPin className="w-4 h-4" /> },
  { id: 'item', label: '道具物品', icon: <Package className="w-4 h-4" /> },
  { id: 'lore', label: '世界观设定', icon: <Sparkles className="w-4 h-4" /> },
  { id: 'thread', label: '剧情线索', icon: <GitBranch className="w-4 h-4" /> },
];

const ARTICLE_TABS: Array<{ id: EntityCategory; label: string; icon: React.ReactNode }> = [
  { id: 'research', label: '资料来源', icon: <BookMarked className="w-4 h-4" /> },
  { id: 'thread', label: '核心论点', icon: <GitBranch className="w-4 h-4" /> },
  { id: 'character', label: '人物访谈', icon: <Users className="w-4 h-4" /> },
  { id: 'location', label: '背景语境', icon: <MapPin className="w-4 h-4" /> },
];

const FIELD_LABELS: Record<string, string> = {
  role: '定位/身份',
  age: '年龄',
  motivation: '核心动机',
  flaw: '性格弱点',
  appearance: '外貌特征',
  atmosphere: '氛围气息',
  significance: '剧情意义',
  rules: '规则机制',
  limitation: '限制代价',
  source: '出处来源',
  keyQuote: '关键引文',
  status: '当前状态',
  clues: '相关线索',
  audience: '目标读者',
  owner: '归属/持有者',
  function: '作用/剧情意义',
};

const CAT_NEW_NAME: Record<EntityCategory, string> = {
  character: '新人物',
  location: '新地点',
  item: '新道具',
  lore: '新设定',
  research: '新资料',
  thread: '新线索/灵感',
};

const DEFAULT_FIELDS: Record<EntityCategory, string[]> = {
  character: ['role', 'age', 'motivation', 'flaw', 'appearance'],
  location: ['atmosphere', 'significance'],
  item: ['owner', 'appearance', 'function'],
  lore: ['rules', 'limitation'],
  research: ['source', 'keyQuote'],
  thread: ['status', 'clues'],
};

function parseDetailsRaw(json: string): Record<string, unknown> {
  try {
    const parsed = JSON.parse(json || '{}');
    return typeof parsed === 'object' && parsed !== null ? (parsed as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

function parseDetails(json: string): Record<string, string> {
  const raw = parseDetailsRaw(json);
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(raw)) {
    if (typeof v === 'string') out[k] = v;
  }
  return out;
}

async function copyText(text: string): Promise<boolean> {
  if (navigator.clipboard && window.isSecureContext) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fall through to legacy execCommand
    }
  }
  const textarea = document.createElement('textarea');
  textarea.value = text;
  textarea.setAttribute('readonly', '');
  textarea.style.position = 'fixed';
  textarea.style.left = '-9999px';
  document.body.appendChild(textarea);
  textarea.select();
  let ok = false;
  try {
    ok = document.execCommand('copy');
  } finally {
    document.body.removeChild(textarea);
  }
  return ok;
}

export const StoryBibleView: React.FC<StoryBibleViewProps> = ({
  project,
  documents,
  entities,
  activeCat: rawActiveCat,
  setActiveCat,
  onCreateEntity,
  onUpdateEntity,
  onDeleteEntity,
  onMoveEntity,
  onOpenDoc,
  theme,
}) => {
  const tabs = project.type === 'article' ? ARTICLE_TABS : NOVEL_TABS;
  const activeCat = tabs.some((t) => t.id === rawActiveCat) ? rawActiveCat : tabs[0].id;
  const [search, setSearch] = useState('');
  const [charView, setCharView] = useState<'wiki' | 'cards' | 'graph'>(() => {
    const saved = localStorage.getItem('inkwell_char_view');
    if (saved === 'cards' || saved === 'graph' || saved === 'wiki') return saved;
    return 'wiki';
  });
  const [selectedWikiId, setSelectedWikiId] = useState<string | null>(null);

  useEffect(() => {
    localStorage.setItem('inkwell_char_view', charView);
  }, [charView]);
  const [creatingNew, setCreatingNew] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingRawExtras, setEditingRawExtras] = useState<Record<string, unknown>>({});
  const [draftName, setDraftName] = useState('');
  const [draftSummary, setDraftSummary] = useState('');
  const [draftTags, setDraftTags] = useState('');
  const [draftDetails, setDraftDetails] = useState<Record<string, string>>({});
  const [uploadingImage, setUploadingImage] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const handleImageUpload = async (file: File | undefined) => {
    if (!file) return;
    setUploadingImage(true);
    try {
      const { url, originalName } = await api.uploadImage(file);
      setDraftDetails((prev) => ({ ...prev, image: url, imageName: originalName }));
    } catch (err) {
      alert(`图片上传失败：${err instanceof Error ? err.message : '请检查文件大小或格式'}`);
    } finally {
      setUploadingImage(false);
    }
  };

  const checkMap = new Map(entities.map((e) => [e.id, checkEntityUsage(e, documents)]));
  const unusedCount = entities.filter((e) => checkMap.get(e.id)?.isUnused).length;
  const missingDetailsCount = entities.filter((e) => checkMap.get(e.id)?.needsDetails).length;

  const filtered = entities.filter((e) => {
    if (e.category !== activeCat) return false;
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      e.name.toLowerCase().includes(q) ||
      e.summary.toLowerCase().includes(q) ||
      e.tags.toLowerCase().includes(q)
    );
  });

  const handleAdd = () => {
    const defaults: Record<string, string> = {};
    for (const key of DEFAULT_FIELDS[activeCat]) {
      defaults[key] = '';
    }
    setSearch('');
    setEditingId(null);
    setDraftName('');
    setDraftSummary('');
    setDraftTags('');
    setDraftDetails(defaults);
    setCreatingNew(true);
  };

  const saveNew = async () => {
    if (!draftName.trim()) return;
    await onCreateEntity({
      category: activeCat,
      name: draftName.trim(),
      summary: draftSummary.trim(),
      details: draftDetails,
      tags: draftTags.trim(),
    });
    setCreatingNew(false);
  };

  const startEdit = (entity: StoryEntity) => {
    setCreatingNew(false);
    setEditingId(entity.id);
    setDraftName(entity.name);
    setDraftSummary(entity.summary);
    setDraftTags(entity.tags);
    const raw = parseDetailsRaw(entity.details_json);
    const extras: Record<string, unknown> = {};
    const parsed: Record<string, string> = {};
    for (const [k, v] of Object.entries(raw)) {
      if (typeof v === 'string') parsed[k] = v;
      else extras[k] = v;
    }
    setEditingRawExtras(extras);
    for (const key of DEFAULT_FIELDS[entity.category] || []) {
      if (!(key in parsed)) parsed[key] = '';
    }
    setDraftDetails(parsed);
  };

  const saveEdit = async (id: string) => {
    await onUpdateEntity(id, {
      name: draftName,
      summary: draftSummary,
      tags: draftTags,
      details: { ...editingRawExtras, ...draftDetails },
    });
    setEditingId(null);
  };

  return (
    <div className={`flex-1 overflow-y-auto p-6 sm:p-8 ${theme.bgApp}`}>
      <div className="max-w-5xl mx-auto">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
          <div>
            <h1 className={`font-editorial text-2xl font-semibold ${theme.textPrimary}`}>
              {project.type === 'article' ? '资料与参考库' : '故事设定集'}
            </h1>
            <p className={`text-sm mt-0.5 ${theme.textMuted}`}>
              共 {entities.length} 条 · {unusedCount} 条未写入正文 · {missingDetailsCount} 条待补充细节
            </p>
          </div>

          <button
            onClick={handleAdd}
            className={`px-3.5 py-2 rounded-lg text-xs font-medium flex items-center gap-1.5 ${theme.accent}`}
          >
            <Plus className="w-4 h-4" /> 新建条目
          </button>
        </div>

        {/* Category Tabs + Search */}
        <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
          <div className={`flex items-center gap-1 p-1 rounded-xl border ${theme.bgPanel} ${theme.border}`}>
            {tabs.map((tab) => {
              const count = entities.filter((e) => e.category === tab.id).length;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveCat(tab.id)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition ${
                    activeCat === tab.id ? theme.accentSoft : `${theme.textSecondary} ${theme.bgHover}`
                  }`}
                >
                  {tab.icon}
                  <span>{tab.label}</span>
                  <span className="opacity-60">({count})</span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2">
            <div className={`flex items-center gap-0.5 p-1 rounded-lg border ${theme.bgPanel} ${theme.border}`}>
              <button
                onClick={() => setCharView('wiki')}
                className={`flex items-center gap-1 px-2.5 py-1 rounded text-xs font-medium transition ${
                  charView === 'wiki' || (charView === 'graph' && activeCat !== 'character')
                    ? theme.accentSoft
                    : `${theme.textSecondary} ${theme.bgHover}`
                }`}
              >
                <BookOpen className="w-3.5 h-3.5" /> Wiki
              </button>
              <button
                onClick={() => setCharView('cards')}
                className={`flex items-center gap-1 px-2.5 py-1 rounded text-xs font-medium transition ${
                  charView === 'cards' ? theme.accentSoft : `${theme.textSecondary} ${theme.bgHover}`
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5" /> 卡片
              </button>
              {activeCat === 'character' && (
                <button
                  onClick={() => setCharView('graph')}
                  className={`flex items-center gap-1 px-2.5 py-1 rounded text-xs font-medium transition ${
                    charView === 'graph' ? theme.accentSoft : `${theme.textSecondary} ${theme.bgHover}`
                  }`}
                >
                  <Share2 className="w-3.5 h-3.5" /> 关系图
                </button>
              )}
            </div>

            <div className="relative">
              <Search className={`w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 ${theme.textMuted}`} />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="搜索条目…"
                className={`pl-8 pr-3 py-1.5 rounded-lg border text-xs outline-none w-52 ${theme.inputBg} ${theme.border} ${theme.textPrimary}`}
              />
            </div>
          </div>
        </div>

        {/* Character Relationship Graph View */}
        {activeCat === 'character' && charView === 'graph' ? (
          <CharacterRelationMap
            characters={filtered}
            onUpdateCharacter={(id, data) => onUpdateEntity(id, data)}
            onJumpToEdit={(entity) => {
              setCharView('cards');
              startEdit(entity);
            }}
            theme={theme}
          />
        ) : (charView === 'wiki' || (charView === 'graph' && activeCat !== 'character')) && !creatingNew && !editingId ? (
          <StoryBibleWikiView
            entities={filtered}
            allEntities={entities}
            documents={documents}
            fieldLabels={FIELD_LABELS}
            canReorder={activeCat === 'thread' && !search.trim()}
            copiedId={copiedId}
            onCopyImage={(entityId, name, url) => {
              copyText(`![${name}](${url})`);
              setCopiedId(entityId);
              setTimeout(() => setCopiedId((prev) => (prev === entityId ? null : prev)), 1800);
            }}
            onEdit={(entity) => {
              setCharView('cards');
              startEdit(entity);
            }}
            onDelete={onDeleteEntity}
            onMove={onMoveEntity}
            onOpenDoc={onOpenDoc}
            onSelectCrossEntity={(cat, id) => {
              setActiveCat(cat);
              setSelectedWikiId(id);
              setSearch('');
            }}
            selectedId={selectedWikiId}
            onSelectId={setSelectedWikiId}
            theme={theme}
          />
        ) : /* Cards Grid */
        filtered.length === 0 && !creatingNew ? (
          <div className={`rounded-2xl border border-dashed p-12 text-center ${theme.border}`}>
            <p className={`text-sm font-medium ${theme.textSecondary}`}>此分类下暂无条目。</p>
            <button
              onClick={handleAdd}
              className={`mt-3 px-3.5 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 ${theme.accentSoft}`}
            >
              <Plus className="w-3.5 h-3.5" /> 创建第一条设定
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {creatingNew && (
              <div className={`rounded-xl border p-5 space-y-3 shadow-sm ${theme.bgElevated} ${theme.border}`}>
                <div className="flex items-center justify-between gap-2">
                  <input
                    autoFocus
                    value={draftName}
                    onChange={(e) => setDraftName(e.target.value)}
                    placeholder={`输入${CAT_NEW_NAME[activeCat] || '条目'}名称…`}
                    className={`flex-1 px-2.5 py-1.5 rounded-lg border text-sm font-semibold outline-none ${theme.inputBg} ${theme.border} ${theme.textPrimary}`}
                  />
                  <button
                    onClick={saveNew}
                    disabled={!draftName.trim()}
                    className="p-1.5 rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-40"
                    title="保存"
                  >
                    <Check className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => setCreatingNew(false)}
                    className={`p-1.5 rounded-lg ${theme.bgHover} ${theme.textMuted}`}
                    title="取消"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <textarea
                  rows={2}
                  value={draftSummary}
                  onChange={(e) => setDraftSummary(e.target.value)}
                  placeholder="一句话概述…"
                  className={`w-full px-2.5 py-1.5 rounded-lg border text-xs outline-none resize-none ${theme.inputBg} ${theme.border} ${theme.textPrimary}`}
                />

                <div className="space-y-2">
                  {Object.entries(draftDetails)
                    .filter(([key]) => key !== 'image' && key !== 'imageName' && key !== 'group' && key !== 'relations')
                    .map(([key, val]) => (
                      <div key={key}>
                        <label className={`block text-[11px] uppercase tracking-wider font-semibold mb-0.5 ${theme.textMuted}`}>
                          {FIELD_LABELS[key] || key}
                        </label>
                        <input
                          value={val}
                          onChange={(e) =>
                            setDraftDetails((prev) => ({ ...prev, [key]: e.target.value }))
                          }
                          className={`w-full px-2.5 py-1 rounded border text-xs outline-none ${theme.inputBg} ${theme.border} ${theme.textPrimary}`}
                        />
                      </div>
                    ))}
                </div>

                <div>
                  <label className={`block text-[11px] uppercase tracking-wider font-semibold mb-1 ${theme.textMuted}`}>
                    参考图片（可选）
                  </label>
                  {draftDetails.image ? (
                    <div className="relative inline-block">
                      <img
                        src={draftDetails.image}
                        alt="预览"
                        className="h-28 w-auto rounded-lg border object-cover"
                      />
                      <button
                        type="button"
                        onClick={() => setDraftDetails((prev) => ({ ...prev, image: '', imageName: '' }))}
                        className="absolute -top-1.5 -right-1.5 p-1 rounded-full bg-red-600 text-white shadow"
                        title="移除图片"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  ) : (
                    <label
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs cursor-pointer ${theme.border} ${theme.bgPanel} ${theme.textSecondary} ${theme.bgHover}`}
                    >
                      <ImagePlus className="w-3.5 h-3.5" />
                      <span>{uploadingImage ? '上传中…' : '上传本地图片'}</span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        disabled={uploadingImage}
                        onChange={(e) => handleImageUpload(e.target.files?.[0])}
                      />
                    </label>
                  )}
                </div>

                <div>
                  <label className={`block text-[11px] uppercase tracking-wider font-semibold mb-0.5 ${theme.textMuted}`}>
                    标签（用逗号分隔）
                  </label>
                  <input
                    value={draftTags}
                    onChange={(e) => setDraftTags(e.target.value)}
                    placeholder="例如：主角, 第一卷"
                    className={`w-full px-2.5 py-1 rounded border text-xs outline-none ${theme.inputBg} ${theme.border} ${theme.textPrimary}`}
                  />
                </div>
              </div>
            )}
            {filtered.map((entity, index) => {
              const isEditing = editingId === entity.id;
              const details = parseDetails(entity.details_json);
              const check = checkMap.get(entity.id);
              const canReorder = !search.trim();

              if (isEditing) {
                return (
                  <div
                    key={entity.id}
                    className={`rounded-xl border p-5 space-y-3 shadow-sm ${theme.bgElevated} ${theme.border}`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <input
                        value={draftName}
                        onChange={(e) => setDraftName(e.target.value)}
                        className={`flex-1 px-2.5 py-1.5 rounded-lg border text-sm font-semibold outline-none ${theme.inputBg} ${theme.border} ${theme.textPrimary}`}
                      />
                      <button
                        onClick={() => saveEdit(entity.id)}
                        className="p-1.5 rounded-lg bg-emerald-600 text-white hover:bg-emerald-700"
                        title="保存"
                      >
                        <Check className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => setEditingId(null)}
                        className={`p-1.5 rounded-lg ${theme.bgHover} ${theme.textMuted}`}
                        title="取消"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>

                    {check && (
                      <div className="flex flex-wrap items-center gap-1.5">
                        {check.isUnused ? (
                          <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-600 dark:text-amber-400">
                            正文中未出现
                          </span>
                        ) : (
                          <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                            正文中出现了 {check.mentionCount} 场
                          </span>
                        )}
                      </div>
                    )}

                    <textarea
                      rows={2}
                      value={draftSummary}
                      onChange={(e) => setDraftSummary(e.target.value)}
                      placeholder="一句话概述…"
                      className={`w-full px-2.5 py-1.5 rounded-lg border text-xs outline-none resize-none ${theme.inputBg} ${theme.border} ${theme.textPrimary}`}
                    />

                    <div className="space-y-2">
                      {Object.entries(draftDetails)
                        .filter(([key]) => key !== 'image' && key !== 'imageName' && key !== 'group' && key !== 'relations')
                        .map(([key, val]) => (
                          <div key={key}>
                            <label className={`block text-[11px] uppercase tracking-wider font-semibold mb-0.5 ${theme.textMuted}`}>
                              {FIELD_LABELS[key] || key}
                            </label>
                            <input
                              value={val}
                              onChange={(e) =>
                                setDraftDetails((prev) => ({ ...prev, [key]: e.target.value }))
                              }
                              className={`w-full px-2.5 py-1 rounded border text-xs outline-none ${theme.inputBg} ${theme.border} ${theme.textPrimary}`}
                            />
                          </div>
                        ))}
                    </div>

                    <div>
                      <label className={`block text-[11px] uppercase tracking-wider font-semibold mb-1 ${theme.textMuted}`}>
                        参考图片（可选）
                      </label>
                      {draftDetails.image ? (
                        <div className="relative inline-block">
                          <img
                            src={draftDetails.image}
                            alt="预览"
                            className="h-28 w-auto rounded-lg border object-cover"
                          />
                          <button
                            type="button"
                            onClick={() => setDraftDetails((prev) => ({ ...prev, image: '', imageName: '' }))}
                            className="absolute -top-1.5 -right-1.5 p-1 rounded-full bg-red-600 text-white shadow"
                            title="移除图片"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </div>
                      ) : (
                        <label
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs cursor-pointer ${theme.border} ${theme.bgPanel} ${theme.textSecondary} ${theme.bgHover}`}
                        >
                          <ImagePlus className="w-3.5 h-3.5" />
                          <span>{uploadingImage ? '上传中…' : '上传本地图片'}</span>
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            disabled={uploadingImage}
                            onChange={(e) => handleImageUpload(e.target.files?.[0])}
                          />
                        </label>
                      )}
                    </div>

                    <div>
                      <label className={`block text-[11px] uppercase tracking-wider font-semibold mb-0.5 ${theme.textMuted}`}>
                        标签（用逗号分隔）
                      </label>
                      <input
                        value={draftTags}
                        onChange={(e) => setDraftTags(e.target.value)}
                        placeholder="例如：主角, 第一卷"
                        className={`w-full px-2.5 py-1 rounded border text-xs outline-none ${theme.inputBg} ${theme.border} ${theme.textPrimary}`}
                      />
                    </div>
                  </div>
                );
              }

              return (
                <div
                  key={entity.id}
                  className={`rounded-xl border p-5 flex flex-col justify-between ${theme.bgElevated} ${theme.border}`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-2 mb-1.5">
                      <div className="flex flex-wrap items-center gap-2 min-w-0">
                        {activeCat === 'thread' && (
                          <span className={`text-[11px] font-mono-code font-semibold px-1.5 py-0.5 rounded ${theme.bgPanel} ${theme.textMuted}`}>
                            #{index + 1}
                          </span>
                        )}
                        <h3 className={`font-editorial text-lg font-semibold ${theme.textPrimary}`}>{entity.name}</h3>
                        {check && (
                          <>
                            {check.isUnused ? (
                              <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-600 dark:text-amber-400">
                                尚未写入正文
                              </span>
                            ) : (
                              <span
                                title={check.appearances
                                  .map((a) => `${a.docTitle}${a.status ? ` [${a.status}]` : ''}${a.note ? `：${a.note}` : ''}`)
                                  .join('\n')}
                                className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 cursor-help"
                              >
                                出现于 {check.mentionCount} 场{check.isWikiCompiled ? ' ✓' : ''}
                              </span>
                            )}
                            {check.needsDetails && (
                              <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-sky-500/15 text-sky-600 dark:text-sky-400">
                                待补充细节
                              </span>
                            )}
                          </>
                        )}
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        {canReorder && (
                          <>
                            <button
                              onClick={() => onMoveEntity(entity.id, 'up')}
                              disabled={index === 0}
                              className={`p-1.5 rounded-lg ${theme.bgHover} ${theme.textMuted} disabled:opacity-25`}
                              title="前移"
                            >
                              <ArrowUp className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => onMoveEntity(entity.id, 'down')}
                              disabled={index === filtered.length - 1}
                              className={`p-1.5 rounded-lg ${theme.bgHover} ${theme.textMuted} disabled:opacity-25`}
                              title="后移"
                            >
                              <ArrowDown className="w-3.5 h-3.5" />
                            </button>
                          </>
                        )}
                        <button
                          onClick={() => startEdit(entity)}
                          className={`p-1.5 rounded-lg ${theme.bgHover} ${theme.textMuted}`}
                          title="编辑"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => {
                            if (confirm(`确定要删除“${entity.name}”吗？`)) onDeleteEntity(entity.id);
                          }}
                          className="p-1.5 rounded-lg text-red-500/70 hover:text-red-500"
                          title="删除"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {details.image && (
                      <div className="mb-3 space-y-1.5">
                        <a href={details.image} target="_blank" rel="noreferrer" className="block">
                          <img
                            src={details.image}
                            alt={entity.name}
                            className={`w-full max-h-48 object-cover rounded-lg border ${theme.border}`}
                          />
                        </a>
                        <button
                          type="button"
                          onClick={async () => {
                            const md = `![${entity.name}](${details.image})`;
                            const ok = await copyText(md);
                            if (ok) {
                              setCopiedId(entity.id);
                              setTimeout(() => setCopiedId((prev) => (prev === entity.id ? null : prev)), 1500);
                            } else {
                              window.prompt('请手动复制以下 Markdown 图片语法：', md);
                            }
                          }}
                          className={`inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded ${theme.bgPanel} ${theme.textMuted} ${theme.bgHover} transition`}
                        >
                          <Copy className="w-3 h-3" />
                          {copiedId === entity.id ? '已复制 MD 图片语法' : `复制 ![${entity.name}](…)`}
                        </button>
                      </div>
                    )}

                    {entity.summary && (
                      <p className={`text-xs leading-relaxed whitespace-pre-line mb-3 ${theme.textSecondary}`}>{entity.summary}</p>
                    )}

                    <dl className="space-y-1.5">
                      {Object.entries(details)
                        .filter(([k, v]) => k !== 'image' && k !== 'imageName' && k !== 'group' && k !== 'relations' && v && v.trim())
                        .map(([k, v]) => (
                          <div key={k} className="text-xs">
                            <span className={`font-semibold ${theme.textMuted}`}>{FIELD_LABELS[k] || k}：</span>
                            <span className={theme.textPrimary}>{v}</span>
                          </div>
                        ))}
                    </dl>
                  </div>

                  {entity.tags && (
                    <div className="mt-3 pt-2.5 border-t border-black/5 dark:border-white/5 flex flex-wrap gap-1.5">
                      {entity.tags
                        .split(',')
                        .map((t) => t.trim())
                        .filter(Boolean)
                        .map((tag) => (
                          <span key={tag} className={`text-[10px] px-2 py-0.5 rounded-full ${theme.accentSoft}`}>
                            #{tag}
                          </span>
                        ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
