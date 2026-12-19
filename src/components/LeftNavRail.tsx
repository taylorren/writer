import React from 'react';
import { PenTool, LayoutGrid, Library, ClipboardCheck, Settings } from 'lucide-react';
import type { ProjectType, ViewMode } from '../types';
import type { ThemeTokens } from '../theme';

interface LeftNavRailProps {
  projectType: ProjectType;
  viewMode: ViewMode;
  setViewMode: (v: ViewMode) => void;
  onRunChecks: () => void;
  onOpenSettings: () => void;
  theme: ThemeTokens;
}

export const LeftNavRail: React.FC<LeftNavRailProps> = ({
  projectType,
  viewMode,
  setViewMode,
  onRunChecks,
  onOpenSettings,
  theme,
}) => {
  const navItems: Array<{ id: ViewMode; label: string; icon: React.ReactNode }> = [
    {
      id: 'bible',
      label: projectType === 'article' ? '资料库' : '设定集',
      icon: <Library className="w-4 h-4" />,
    },
    { id: 'outline', label: '大纲', icon: <LayoutGrid className="w-4 h-4" /> },
    { id: 'write', label: '写作', icon: <PenTool className="w-4 h-4" /> },
  ];

  return (
    <aside
      className={`w-16 shrink-0 border-r flex flex-col items-center justify-between py-3 select-none ${theme.bgPanel} ${theme.border}`}
    >
      <div className="flex flex-col items-center gap-1.5 w-full px-1.5">
        {navItems.map((item) => {
          const active = viewMode === item.id;
          return (
            <button
              key={item.id}
              onClick={() => setViewMode(item.id)}
              title={item.label}
              className={`w-full py-2 px-1 rounded-xl flex flex-col items-center gap-1 text-[10px] font-medium transition ${
                active ? theme.accentSoft : `${theme.textSecondary} ${theme.bgHover}`
              }`}
            >
              {item.icon}
              <span className="truncate max-w-full">{item.label}</span>
            </button>
          );
        })}
      </div>

      <div className="flex flex-col items-center gap-1.5 w-full px-1.5">
        <button
          onClick={onRunChecks}
          title="运行文稿与灵感检查"
          className={`w-full py-2 px-1 rounded-xl flex flex-col items-center gap-1 text-[10px] font-medium transition ${theme.textSecondary} ${theme.bgHover}`}
        >
          <ClipboardCheck className="w-4 h-4" />
          <span>检查</span>
        </button>

        <button
          onClick={onOpenSettings}
          title="作品设置"
          className={`w-full py-2 px-1 rounded-xl flex flex-col items-center gap-1 text-[10px] font-medium transition ${theme.textMuted} ${theme.bgHover}`}
        >
          <Settings className="w-4 h-4" />
          <span>作品</span>
        </button>
      </div>
    </aside>
  );
};
