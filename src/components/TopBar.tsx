import React, { useState, useRef, useEffect } from 'react';
import {
  BookOpen,
  FileText,
  Plus,
  Download,
  Maximize2,
  Minimize2,
  PanelLeft,
  PanelRight,
  ChevronDown,
  Check,
  Palette,
  Lightbulb,
  Save,
} from 'lucide-react';
import type { Project, ThemeMode, ViewMode } from '../types';
import type { ThemeTokens } from '../theme';
import { api } from '../api';

interface TopBarProps {
  projects: Project[];
  activeProject: Project | null;
  viewMode: ViewMode;
  themeMode: ThemeMode;
  setThemeMode: (t: ThemeMode) => void;
  theme: ThemeTokens;
  focusMode: boolean;
  setFocusMode: (f: boolean) => void;
  showLeft: boolean;
  setShowLeft: (s: boolean) => void;
  showRight: boolean;
  setShowRight: (s: boolean) => void;
  saveStatus: 'saved' | 'saving' | 'unsaved' | 'error';
  onSaveNow: () => void;
  onSelectProject: (id: string) => void;
  onNewProject: () => void;
  onQuickIdea: () => void;
}

const THEME_LABELS: Record<ThemeMode, string> = {
  paper: '素纸浅色',
  sepia: '羊皮护眼',
  ink: '墨夜深色',
};

export const TopBar: React.FC<TopBarProps> = ({
  projects,
  activeProject,
  viewMode,
  themeMode,
  setThemeMode,
  theme,
  focusMode,
  setFocusMode,
  showLeft,
  setShowLeft,
  showRight,
  setShowRight,
  saveStatus,
  onSaveNow,
  onSelectProject,
  onNewProject,
  onQuickIdea,
}) => {
  const [projectMenuOpen, setProjectMenuOpen] = useState(false);
  const [exportMenuOpen, setExportMenuOpen] = useState(false);
  const [themeMenuOpen, setThemeMenuOpen] = useState(false);

  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setProjectMenuOpen(false);
        setExportMenuOpen(false);
        setThemeMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const saveLabel =
    saveStatus === 'saving'
      ? '保存中…'
      : saveStatus === 'unsaved'
      ? '已修改'
      : saveStatus === 'error'
      ? '保存失败'
      : '已保存';

  const saveBadgeCls =
    saveStatus === 'unsaved'
      ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
      : saveStatus === 'error'
      ? 'bg-red-500/15 text-red-600 dark:text-red-400'
      : saveStatus === 'saving'
      ? 'bg-sky-500/15 text-sky-600 dark:text-sky-400'
      : 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400';

  if (focusMode) {
    return (
      <div className="fixed top-3 right-4 z-40 flex items-center gap-2">
        <span className={`text-xs px-2.5 py-1 rounded-full ${theme.bgPanel} ${theme.textMuted} border ${theme.border}`}>
          {saveLabel}
        </span>
        <button
          onClick={() => setFocusMode(false)}
          title="退出专注模式 (Ctrl+\)"
          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border ${theme.bgPanel} ${theme.border} ${theme.textSecondary} ${theme.bgHover} shadow-sm transition`}
        >
          <Minimize2 className="w-3.5 h-3.5" />
          退出专注
        </button>
      </div>
    );
  }

  return (
    <header
      ref={menuRef}
      className={`h-12 px-3 flex items-center justify-between border-b ${theme.bgPanel} ${theme.border} select-none shrink-0`}
    >
      {/* Left: Chapter Binder toggle + Project Switcher */}
      <div className="flex items-center gap-2 min-w-0">
        {viewMode === 'write' && (
          <button
            onClick={() => setShowLeft(!showLeft)}
            title="切换章节目录栏"
            className={`p-1.5 rounded-md ${theme.bgHover} ${showLeft ? theme.textPrimary : theme.textMuted} transition`}
          >
            <PanelLeft className="w-4 h-4" />
          </button>
        )}

        <div className="relative">
          <button
            onClick={() => {
              setProjectMenuOpen(!projectMenuOpen);
              setExportMenuOpen(false);
              setThemeMenuOpen(false);
            }}
            className={`flex items-center gap-2 px-2.5 py-1.5 rounded-lg ${theme.bgHover} transition max-w-[280px]`}
          >
            {activeProject?.type === 'article' ? (
              <FileText className="w-4 h-4 shrink-0 opacity-75" />
            ) : (
              <BookOpen className="w-4 h-4 shrink-0 opacity-75" />
            )}
            <span className={`font-semibold text-sm truncate ${theme.textPrimary}`}>
              {activeProject ? activeProject.title : '墨井工坊'}
            </span>
            <ChevronDown className={`w-3.5 h-3.5 shrink-0 ${theme.textMuted}`} />
          </button>

          {projectMenuOpen && (
            <div
              className={`absolute left-0 mt-1.5 w-72 rounded-xl border shadow-xl z-50 py-1.5 ${theme.bgElevated} ${theme.border}`}
            >
              <div className={`px-3 py-1 text-[11px] font-semibold uppercase tracking-wider ${theme.textMuted}`}>
                我的作品
              </div>
              <div className="max-h-64 overflow-y-auto">
                {projects.map((p) => (
                  <button
                    key={p.id}
                    onClick={() => {
                      onSelectProject(p.id);
                      setProjectMenuOpen(false);
                    }}
                    className={`w-full px-3 py-2 flex items-center justify-between text-left text-sm ${theme.bgHover} transition`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      {p.type === 'article' ? (
                        <FileText className={`w-4 h-4 shrink-0 ${theme.textMuted}`} />
                      ) : (
                        <BookOpen className={`w-4 h-4 shrink-0 ${theme.textMuted}`} />
                      )}
                      <div className="min-w-0">
                        <div className={`font-medium truncate ${theme.textPrimary}`}>{p.title}</div>
                        <div className={`text-[11px] ${theme.textMuted}`}>
                          {p.type === 'novel' ? '小说' : '文章'} · {(p.total_words ?? 0).toLocaleString()} 字
                        </div>
                      </div>
                    </div>
                    {p.id === activeProject?.id && <Check className="w-4 h-4 shrink-0 opacity-80" />}
                  </button>
                ))}
              </div>
              <div className={`my-1 border-t ${theme.border}`} />
              <button
                onClick={() => {
                  setProjectMenuOpen(false);
                  onNewProject();
                }}
                className={`w-full px-3 py-2 flex items-center gap-2 text-sm font-medium ${theme.textPrimary} ${theme.bgHover} transition`}
              >
                <Plus className="w-4 h-4" />
                新建小说或文章…
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Right: Save Status (outside write mode), Quick Idea, Theme, Export, Focus, Reference Panel */}
      <div className="flex items-center gap-1.5">
        {viewMode !== 'write' && activeProject && (
          <>
            <button
              onClick={onSaveNow}
              title="立即保存 (Ctrl+S)"
              className={`p-1.5 rounded-md transition ${
                saveStatus === 'unsaved' || saveStatus === 'error'
                  ? theme.accent
                  : `${theme.bgHover} ${theme.textSecondary}`
              }`}
            >
              <Save className="w-3.5 h-3.5" />
            </button>
            <span className={`text-[11px] font-medium px-2 py-0.5 rounded-full mr-1 ${saveBadgeCls}`}>
              {saveLabel}
            </span>
          </>
        )}

        {activeProject && (
          <button
            onClick={onQuickIdea}
            title="快速记录灵感 (Ctrl+Shift+I)"
            className={`px-2.5 py-1 rounded-lg text-xs font-medium flex items-center gap-1.5 ${theme.accentSoft} hover:opacity-90 transition`}
          >
            <Lightbulb className="w-3.5 h-3.5" />
            <span className="hidden md:inline">记灵感</span>
          </button>
        )}

        {/* Theme Switcher */}
        <div className="relative">
          <button
            onClick={() => {
              setThemeMenuOpen(!themeMenuOpen);
              setExportMenuOpen(false);
              setProjectMenuOpen(false);
            }}
            title="切换界面主题"
            className={`p-1.5 rounded-md ${theme.bgHover} ${theme.textSecondary} transition`}
          >
            <Palette className="w-4 h-4" />
          </button>
          {themeMenuOpen && (
            <div
              className={`absolute right-0 mt-1.5 w-36 rounded-xl border shadow-xl z-50 py-1 ${theme.bgElevated} ${theme.border}`}
            >
              {(['paper', 'sepia', 'ink'] as ThemeMode[]).map((t) => (
                <button
                  key={t}
                  onClick={() => {
                    setThemeMode(t);
                    setThemeMenuOpen(false);
                  }}
                  className={`w-full px-3 py-1.5 flex items-center justify-between text-xs font-medium ${theme.textPrimary} ${theme.bgHover}`}
                >
                  <span>{THEME_LABELS[t]}</span>
                  {themeMode === t && <Check className="w-3.5 h-3.5" />}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Export Menu */}
        {activeProject && (
          <div className="relative">
            <button
              onClick={() => {
                setExportMenuOpen(!exportMenuOpen);
                setThemeMenuOpen(false);
                setProjectMenuOpen(false);
              }}
              title="导出作品"
              className={`p-1.5 rounded-md ${theme.bgHover} ${theme.textSecondary} transition`}
            >
              <Download className="w-4 h-4" />
            </button>
            {exportMenuOpen && (
              <div
                className={`absolute right-0 mt-1.5 w-60 rounded-xl border shadow-xl z-50 py-1 ${theme.bgElevated} ${theme.border}`}
              >
                <a
                  href={api.exportUrl(activeProject.id, 'markdown', false)}
                  onClick={() => setExportMenuOpen(false)}
                  className={`block px-3 py-2 text-xs font-medium ${theme.textPrimary} ${theme.bgHover}`}
                >
                  导出纯净 Markdown (.md)
                  <span className={`block text-[10px] font-normal ${theme.textMuted}`}>自动去除文中批注与草稿笔记</span>
                </a>
                <a
                  href={api.exportUrl(activeProject.id, 'markdown', true)}
                  onClick={() => setExportMenuOpen(false)}
                  className={`block px-3 py-2 text-xs font-medium ${theme.textPrimary} ${theme.bgHover}`}
                >
                  导出含批注 Markdown (.md)
                  <span className={`block text-[10px] font-normal ${theme.textMuted}`}>保留 [[note: …]] 与随手笔记</span>
                </a>
                <div className={`my-1 border-t ${theme.border}`} />
                <a
                  href={api.exportUrl(activeProject.id, 'json')}
                  onClick={() => setExportMenuOpen(false)}
                  className={`block px-3 py-2 text-xs font-medium ${theme.textPrimary} ${theme.bgHover}`}
                >
                  导出完整备份 (.json)
                </a>
              </div>
            )}
          </div>
        )}

        <button
          onClick={() => setFocusMode(true)}
          title="专注模式 (Ctrl+\)"
          className={`p-1.5 rounded-md ${theme.bgHover} ${theme.textSecondary} transition`}
        >
          <Maximize2 className="w-4 h-4" />
        </button>

        <button
          onClick={() => setShowRight(!showRight)}
          title="切换右侧参考与检查栏"
          className={`p-1.5 rounded-md ${theme.bgHover} ${showRight ? theme.textPrimary : theme.textMuted} transition`}
        >
          <PanelRight className="w-4 h-4" />
        </button>
      </div>
    </header>
  );
};
