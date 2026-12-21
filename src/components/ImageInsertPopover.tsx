import React, { useMemo, useState, useEffect, useRef } from 'react';
import { Search, X, RotateCw } from 'lucide-react';
import type { StoryEntity } from '../types';
import type { ThemeTokens } from '../theme';

interface ImageInsertPopoverProps {
  x: number;
  y: number;
  entities: StoryEntity[];
  onInsert: (markdown: string) => void;
  onClose: () => void;
  theme: ThemeTokens;
}

interface ImageCandidate {
  id: string;
  name: string;
  url: string;
  category: string;
}

export const ImageInsertPopover: React.FC<ImageInsertPopoverProps> = ({
  x,
  y,
  entities,
  onInsert,
  onClose,
  theme,
}) => {
  const [query, setQuery] = useState('');
  const [reversed, setReversed] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const candidates = useMemo<ImageCandidate[]>(() => {
    const list: ImageCandidate[] = [];
    for (const e of entities) {
      try {
        const d = JSON.parse(e.details_json || '{}');
        if (typeof d?.image === 'string' && d.image.trim()) {
          list.push({ id: e.id, name: e.name, url: d.image.trim(), category: e.category });
        }
      } catch {}
    }
    return list;
  }, [entities]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return candidates.slice(0, 24);
    return candidates.filter((c) => c.name.toLowerCase().includes(q)).slice(0, 36);
  }, [candidates, query]);

  // Keep popover inside viewport
  const left = Math.max(12, Math.min(x, window.innerWidth - 360));
  const top = Math.max(12, Math.min(y, window.innerHeight - 400));

  return (
    <div
      className="fixed inset-0 z-50"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        style={{ left, top }}
        className={`fixed w-[340px] max-h-[380px] flex flex-col rounded-2xl border shadow-2xl overflow-hidden ${theme.bgElevated} ${theme.border}`}
      >
        <div className={`px-3 py-2 border-b flex items-center gap-2 ${theme.border} ${theme.bgPanel}`}>
          <Search className={`w-3.5 h-3.5 shrink-0 ${theme.textMuted}`} />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="搜塔罗牌 / 图片名称…（如 圣杯七、世界）"
            className={`flex-1 bg-transparent text-xs outline-none ${theme.textPrimary}`}
          />
          <button
            onClick={() => setReversed(!reversed)}
            title="切换正位 / 逆位（逆位将自动倒转 180°）"
            className={`px-1.5 py-0.5 rounded text-[10px] font-medium flex items-center gap-0.5 shrink-0 transition ${
              reversed
                ? 'bg-violet-500/20 text-violet-700 dark:text-violet-300 ring-1 ring-violet-500/40'
                : `${theme.bgHover} ${theme.textMuted}`
            }`}
          >
            <RotateCw className="w-2.5 h-2.5" />
            {reversed ? '逆位' : '正位'}
          </button>
          <button onClick={onClose} className={`p-0.5 rounded ${theme.bgHover} ${theme.textMuted}`}>
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-2 grid grid-cols-3 gap-1.5">
          {filtered.length === 0 ? (
            <div className={`col-span-3 py-8 text-center text-xs ${theme.textMuted}`}>
              未找到匹配图片
            </div>
          ) : (
            filtered.map((item) => {
              const label = reversed && !item.name.includes('逆位') ? `${item.name}（逆位）` : item.name;
              const shortName = item.name.replace(/^塔罗牌｜/, '');
              return (
                <button
                  key={item.id}
                  onClick={() => {
                    onInsert(`![${label}](${item.url})`);
                    onClose();
                  }}
                  className={`flex flex-col items-center gap-1 p-1.5 rounded-xl border transition text-center ${theme.border} ${theme.bgPanel} ${theme.bgHover}`}
                >
                  <img
                    src={item.url}
                    alt={item.name}
                    loading="lazy"
                    className={`h-16 w-auto max-w-full object-contain rounded transition-transform ${
                      reversed ? 'rotate-180' : ''
                    }`}
                  />
                  <span className={`text-[10px] leading-tight line-clamp-2 ${theme.textPrimary}`}>
                    {shortName}
                  </span>
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
