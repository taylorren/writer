import React from 'react';
import { X, Trash2 } from 'lucide-react';
import type { Project } from '../types';
import type { ThemeTokens } from '../theme';

interface ProjectSettingsModalProps {
  open: boolean;
  project: Project;
  onClose: () => void;
  onUpdateProject: (patch: Partial<Project>) => void;
  onDeleteProject: () => void;
  theme: ThemeTokens;
}

export const ProjectSettingsModal: React.FC<ProjectSettingsModalProps> = ({
  open,
  project,
  onClose,
  onUpdateProject,
  onDeleteProject,
  theme,
}) => {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
      <div className={`w-full max-w-md rounded-2xl border shadow-2xl p-6 ${theme.bgElevated} ${theme.border}`}>
        <div className="flex items-center justify-between mb-4">
          <h2 className={`text-base font-semibold ${theme.textPrimary}`}>作品设置</h2>
          <button onClick={onClose} className={`p-1 rounded-lg ${theme.bgHover} ${theme.textMuted}`}>
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-3.5">
          <div>
            <label className={`block text-[11px] font-semibold uppercase tracking-wider mb-1 ${theme.textMuted}`}>
              作品标题
            </label>
            <input
              value={project.title}
              onChange={(e) => onUpdateProject({ title: e.target.value })}
              className={`w-full px-3 py-2 rounded-lg border text-sm outline-none ${theme.inputBg} ${theme.border} ${theme.textPrimary}`}
            />
          </div>

          <div>
            <label className={`block text-[11px] font-semibold uppercase tracking-wider mb-1 ${theme.textMuted}`}>
              题材 / 主题
            </label>
            <input
              value={project.genre}
              onChange={(e) => onUpdateProject({ genre: e.target.value })}
              className={`w-full px-3 py-2 rounded-lg border text-sm outline-none ${theme.inputBg} ${theme.border} ${theme.textPrimary}`}
            />
          </div>

          <div>
            <label className={`block text-[11px] font-semibold uppercase tracking-wider mb-1 ${theme.textMuted}`}>
              作品简介
            </label>
            <textarea
              rows={3}
              value={project.synopsis}
              onChange={(e) => onUpdateProject({ synopsis: e.target.value })}
              className={`w-full px-3 py-2 rounded-lg border text-xs outline-none resize-y ${theme.inputBg} ${theme.border} ${theme.textPrimary}`}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={`block text-[11px] font-semibold uppercase tracking-wider mb-1 ${theme.textMuted}`}>
                目标字数
              </label>
              <input
                type="number"
                min={100}
                value={project.target_words}
                onChange={(e) => onUpdateProject({ target_words: Number(e.target.value) || 0 })}
                className={`w-full px-3 py-1.5 rounded-lg border text-sm outline-none ${theme.inputBg} ${theme.border} ${theme.textPrimary}`}
              />
            </div>
            <div>
              <label className={`block text-[11px] font-semibold uppercase tracking-wider mb-1 ${theme.textMuted}`}>
                每日目标
              </label>
              <input
                type="number"
                min={50}
                value={project.daily_goal}
                onChange={(e) => onUpdateProject({ daily_goal: Number(e.target.value) || 0 })}
                className={`w-full px-3 py-1.5 rounded-lg border text-sm outline-none ${theme.inputBg} ${theme.border} ${theme.textPrimary}`}
              />
            </div>
          </div>

          <div className="pt-4 border-t border-black/10 dark:border-white/10 flex items-center justify-between">
            <button
              onClick={() => {
                if (confirm(`确定要删除作品《${project.title}》及其全部章节吗？`)) {
                  onDeleteProject();
                  onClose();
                }
              }}
              className="px-3 py-1.5 rounded-lg text-xs font-medium text-red-500 hover:bg-red-500/10 flex items-center gap-1.5 transition"
            >
              <Trash2 className="w-3.5 h-3.5" /> 删除作品
            </button>

            <button onClick={onClose} className={`px-4 py-1.5 rounded-lg text-xs font-medium ${theme.accent}`}>
              完成
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
