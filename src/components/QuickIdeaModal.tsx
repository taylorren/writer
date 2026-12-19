import React, { useState } from 'react';
import { Lightbulb, X } from 'lucide-react';
import type { EntityCategory, ProjectType } from '../types';
import type { ThemeTokens } from '../theme';

interface QuickIdeaModalProps {
  open: boolean;
  projectType: ProjectType;
  onClose: () => void;
  onSave: (data: {
    category: EntityCategory;
    name: string;
    summary: string;
    details: Record<string, string>;
    tags: string;
  }) => Promise<void>;
  theme: ThemeTokens;
}

export const QuickIdeaModal: React.FC<QuickIdeaModalProps> = ({
  open,
  projectType,
  onClose,
  onSave,
  theme,
}) => {
  const [category, setCategory] = useState<EntityCategory>(projectType === 'article' ? 'research' : 'thread');
  const [name, setName] = useState('');
  const [summary, setSummary] = useState('');
  const [tags, setTags] = useState('灵感');
  const [saving, setSaving] = useState(false);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || saving) return;
    setSaving(true);
    try {
      await onSave({
        category,
        name: name.trim(),
        summary: summary.trim(),
        details: {},
        tags: tags.trim(),
      });
      setName('');
      setSummary('');
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center pt-20 bg-black/40 backdrop-blur-xs p-4">
      <div className={`w-full max-w-md rounded-2xl border shadow-2xl p-5 ${theme.bgElevated} ${theme.border}`}>
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <Lightbulb className="w-4 h-4 text-amber-500" />
            <h2 className={`text-sm font-semibold ${theme.textPrimary}`}>记录灵感 / 设定细节</h2>
          </div>
          <button onClick={onClose} className={`p-1 rounded-lg ${theme.bgHover} ${theme.textMuted}`}>
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          <div>
            <label className={`block text-[11px] font-medium mb-1 ${theme.textMuted}`}>分类</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as EntityCategory)}
              className={`w-full px-2.5 py-1.5 rounded-lg border text-xs outline-none ${theme.inputBg} ${theme.border} ${theme.textPrimary}`}
            >
              {projectType === 'article' ? (
                <>
                  <option value="research">资料 / 来源</option>
                  <option value="thread">核心论点 / 灵感</option>
                  <option value="character">人物 / 访谈</option>
                  <option value="location">背景 / 场景</option>
                </>
              ) : (
                <>
                  <option value="thread">剧情线索 / 灵感</option>
                  <option value="character">人物角色</option>
                  <option value="location">地点场景</option>
                  <option value="item">道具物品</option>
                  <option value="lore">世界观 / 设定</option>
                </>
              )}
            </select>
          </div>

          <div>
            <input
              autoFocus
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="灵感标题、角色名或伏笔…"
              className={`w-full px-3 py-2 rounded-lg border text-sm outline-none ${theme.inputBg} ${theme.border} ${theme.textPrimary}`}
            />
          </div>

          <div>
            <textarea
              rows={3}
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder="趁灵感还没溜走，先记下细节…"
              className={`w-full px-3 py-2 rounded-lg border text-xs leading-relaxed outline-none resize-none ${theme.inputBg} ${theme.border} ${theme.textPrimary}`}
            />
          </div>

          <div>
            <input
              value={tags}
              onChange={(e) => setTags(e.target.value)}
              placeholder="标签（用逗号分隔）"
              className={`w-full px-3 py-1.5 rounded-lg border text-xs outline-none ${theme.inputBg} ${theme.border} ${theme.textPrimary}`}
            />
          </div>

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium ${theme.textSecondary} ${theme.bgHover}`}
            >
              取消
            </button>
            <button
              type="submit"
              disabled={!name.trim() || saving}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-medium disabled:opacity-50 ${theme.accent}`}
            >
              {saving ? '保存中…' : '保存到设定集'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
