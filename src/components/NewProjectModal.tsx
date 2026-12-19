import React, { useState } from 'react';
import { X, BookOpen, FileText } from 'lucide-react';
import type { ProjectType } from '../types';
import type { ThemeTokens } from '../theme';

interface NewProjectModalProps {
  open: boolean;
  onClose: () => void;
  onCreate: (data: {
    title: string;
    type: ProjectType;
    genre: string;
    synopsis: string;
    target_words: number;
    daily_goal: number;
  }) => Promise<void>;
  theme: ThemeTokens;
}

export const NewProjectModal: React.FC<NewProjectModalProps> = ({ open, onClose, onCreate, theme }) => {
  const [type, setType] = useState<ProjectType>('novel');
  const [title, setTitle] = useState('');
  const [genre, setGenre] = useState('');
  const [synopsis, setSynopsis] = useState('');
  const [targetWords, setTargetWords] = useState(50000);
  const [dailyGoal, setDailyGoal] = useState(1000);
  const [submitting, setSubmitting] = useState(false);

  if (!open) return null;

  const handleTypeChange = (next: ProjectType) => {
    setType(next);
    if (next === 'novel') {
      setTargetWords(50000);
      setDailyGoal(1000);
    } else {
      setTargetWords(2000);
      setDailyGoal(500);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || submitting) return;
    setSubmitting(true);
    try {
      await onCreate({
        title: title.trim(),
        type,
        genre: genre.trim(),
        synopsis: synopsis.trim(),
        target_words: Number(targetWords) || 1000,
        daily_goal: Number(dailyGoal) || 500,
      });
      setTitle('');
      setGenre('');
      setSynopsis('');
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
      <div className={`w-full max-w-lg rounded-2xl border shadow-2xl p-6 ${theme.bgElevated} ${theme.border}`}>
        <div className="flex items-center justify-between mb-4">
          <h2 className={`text-lg font-semibold ${theme.textPrimary}`}>新建作品</h2>
          <button onClick={onClose} className={`p-1 rounded-lg ${theme.bgHover} ${theme.textMuted}`}>
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => handleTypeChange('novel')}
              className={`p-3 rounded-xl border text-left transition ${
                type === 'novel' ? `${theme.accentSoft} border-current` : `${theme.border} ${theme.bgHover}`
              }`}
            >
              <BookOpen className="w-5 h-5 mb-1.5" />
              <div className={`font-semibold text-sm ${theme.textPrimary}`}>小说 / 长篇</div>
              <div className={`text-xs ${theme.textMuted}`}>分卷章节、场景与设定集</div>
            </button>
            <button
              type="button"
              onClick={() => handleTypeChange('article')}
              className={`p-3 rounded-xl border text-left transition ${
                type === 'article' ? `${theme.accentSoft} border-current` : `${theme.border} ${theme.bgHover}`
              }`}
            >
              <FileText className="w-5 h-5 mb-1.5" />
              <div className={`font-semibold text-sm ${theme.textPrimary}`}>文章 / 随笔</div>
              <div className={`text-xs ${theme.textMuted}`}>分段结构、论点与资料库</div>
            </button>
          </div>

          <div>
            <label className={`block text-xs font-medium mb-1 ${theme.textSecondary}`}>作品标题 *</label>
            <input
              autoFocus
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={type === 'novel' ? '例如：潮汐绘玻璃' : '例如：关于慢软件的几则笔记'}
              className={`w-full px-3 py-2 rounded-lg border text-sm outline-none ${theme.inputBg} ${theme.border} ${theme.textPrimary}`}
            />
          </div>

          <div>
            <label className={`block text-xs font-medium mb-1 ${theme.textSecondary}`}>
              {type === 'novel' ? '题材 / 风格' : '主题 / 栏目'}
            </label>
            <input
              value={genre}
              onChange={(e) => setGenre(e.target.value)}
              placeholder={type === 'novel' ? '例如：奇幻悬疑' : '例如：技术与写作'}
              className={`w-full px-3 py-2 rounded-lg border text-sm outline-none ${theme.inputBg} ${theme.border} ${theme.textPrimary}`}
            />
          </div>

          <div>
            <label className={`block text-xs font-medium mb-1 ${theme.textSecondary}`}>一句话简介 / 梗概</label>
            <textarea
              rows={2}
              value={synopsis}
              onChange={(e) => setSynopsis(e.target.value)}
              placeholder="简要记下这部作品的核心想法…"
              className={`w-full px-3 py-2 rounded-lg border text-sm outline-none resize-none ${theme.inputBg} ${theme.border} ${theme.textPrimary}`}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={`block text-xs font-medium mb-1 ${theme.textSecondary}`}>目标字数</label>
              <input
                type="number"
                min={100}
                value={targetWords}
                onChange={(e) => setTargetWords(Number(e.target.value))}
                className={`w-full px-3 py-2 rounded-lg border text-sm outline-none ${theme.inputBg} ${theme.border} ${theme.textPrimary}`}
              />
            </div>
            <div>
              <label className={`block text-xs font-medium mb-1 ${theme.textSecondary}`}>每日目标（字）</label>
              <input
                type="number"
                min={50}
                value={dailyGoal}
                onChange={(e) => setDailyGoal(Number(e.target.value))}
                className={`w-full px-3 py-2 rounded-lg border text-sm outline-none ${theme.inputBg} ${theme.border} ${theme.textPrimary}`}
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className={`px-4 py-2 rounded-lg text-sm font-medium ${theme.textSecondary} ${theme.bgHover}`}
            >
              取消
            </button>
            <button
              type="submit"
              disabled={!title.trim() || submitting}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition disabled:opacity-50 ${theme.accent}`}
            >
              {submitting ? '创建中…' : '创建作品'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
