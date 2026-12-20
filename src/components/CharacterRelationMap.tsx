import React, { useMemo, useState } from 'react';
import { Plus, Trash2, Edit3, X } from 'lucide-react';
import type { StoryEntity } from '../types';
import type { ThemeTokens } from '../theme';

export interface CharacterRelation {
  target: string;
  label: string;
  style?: 'solid' | 'dashed';
}

interface CharacterRelationMapProps {
  characters: StoryEntity[];
  onUpdateCharacter: (
    id: string,
    data: { details: Record<string, unknown> }
  ) => Promise<void>;
  onJumpToEdit: (entity: StoryEntity) => void;
  theme: ThemeTokens;
}

function parseRawDetails(json: string): Record<string, unknown> {
  try {
    const parsed = JSON.parse(json || '{}');
    return typeof parsed === 'object' && parsed !== null ? (parsed as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

function getGroup(det: Record<string, unknown>): string {
  const g = typeof det.group === 'string' ? det.group.trim() : '';
  return g || '未分组';
}

function getRelations(det: Record<string, unknown>): CharacterRelation[] {
  if (!Array.isArray(det.relations)) return [];
  return det.relations.filter(
    (r): r is CharacterRelation =>
      typeof r === 'object' &&
      r !== null &&
      typeof (r as CharacterRelation).target === 'string' &&
      typeof (r as CharacterRelation).label === 'string'
  );
}

function shortLabel(name: string): string {
  const clean = name.replace(/^【[^】]+】/, '');
  return clean.length > 10 ? `${clean.slice(0, 9)}…` : clean;
}

const NEUTRAL_PALETTE = {
  bg: 'rgba(120, 113, 108, 0.06)',
  border: 'rgba(120, 113, 108, 0.28)',
  badge: 'bg-stone-500/15 text-stone-700 dark:text-stone-300',
};

const GROUP_PALETTES = [
  {
    bg: 'rgba(180, 83, 9, 0.06)',
    border: 'rgba(180, 83, 9, 0.28)',
    badge: 'bg-amber-500/15 text-amber-700 dark:text-amber-300',
  },
  {
    bg: 'rgba(14, 116, 144, 0.06)',
    border: 'rgba(14, 116, 144, 0.28)',
    badge: 'bg-cyan-500/15 text-cyan-700 dark:text-cyan-300',
  },
  {
    bg: 'rgba(109, 40, 217, 0.06)',
    border: 'rgba(109, 40, 217, 0.28)',
    badge: 'bg-violet-500/15 text-violet-700 dark:text-violet-300',
  },
  {
    bg: 'rgba(5, 150, 105, 0.06)',
    border: 'rgba(5, 150, 105, 0.28)',
    badge: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300',
  },
];

function getGroupPalette(name: string, orderedGroups: string[]) {
  if (name === '未分组') return NEUTRAL_PALETTE;
  const idx = orderedGroups.indexOf(name);
  if (idx < 0) return NEUTRAL_PALETTE;
  return GROUP_PALETTES[idx % GROUP_PALETTES.length];
}

export const CharacterRelationMap: React.FC<CharacterRelationMapProps> = ({
  characters,
  onUpdateCharacter,
  onJumpToEdit,
  theme,
}) => {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [newTarget, setNewTarget] = useState('');
  const [newLabel, setNewLabel] = useState('');
  const [newStyle, setNewStyle] = useState<'solid' | 'dashed'>('solid');
  const [saving, setSaving] = useState(false);

  const focusId = hoveredId || selectedId;

  const { groups, nodeMap, edges, svgHeight } = useMemo(() => {
    const byGroup = new Map<string, StoryEntity[]>();
    const nameToEntity = new Map<string, StoryEntity>();

    for (const c of characters) {
      nameToEntity.set(c.name, c);
      const g = getGroup(parseRawDetails(c.details_json));
      const list = byGroup.get(g) ?? [];
      list.push(c);
      byGroup.set(g, list);
    }

    const orderedGroupNames = [
      ...Array.from(byGroup.keys()).filter((g) => g !== '未分组'),
      ...(byGroup.has('未分组') ? ['未分组'] : []),
    ];

    const colWidth = 310;
    const colGap = 48;
    const padX = 28;
    const padTop = 58;
    const nodeW = 190;
    const nodeH = 44;
    const nodeGapY = 20;

    let maxH = 460;
    const positioned = new Map<
      string,
      { entity: StoryEntity; x: number; y: number; cx: number; cy: number; w: number; h: number; group: string }
    >();
    const groupBoxes: Array<{ name: string; x: number; y: number; w: number; h: number; count: number }> = [];

    orderedGroupNames.forEach((gName, colIdx) => {
      const list = byGroup.get(gName) ?? [];
      const gx = padX + colIdx * (colWidth + colGap);
      const innerH = list.length * nodeH + Math.max(0, list.length - 1) * nodeGapY;
      const boxH = Math.max(180, innerH + 68);
      maxH = Math.max(maxH, padTop + boxH + 24);
      groupBoxes.push({ name: gName, x: gx, y: 18, w: colWidth, h: boxH, count: list.length });

      list.forEach((entity, idx) => {
        const nx = gx + (colWidth - nodeW) / 2;
        const ny = padTop + idx * (nodeH + nodeGapY);
        positioned.set(entity.id, {
          entity,
          x: nx,
          y: ny,
          cx: nx + nodeW / 2,
          cy: ny + nodeH / 2,
          w: nodeW,
          h: nodeH,
          group: gName,
        });
      });
    });

    const builtEdges: Array<{
      key: string;
      fromId: string;
      toId: string;
      label: string;
      style: 'solid' | 'dashed';
    }> = [];

    for (const c of characters) {
      const rels = getRelations(parseRawDetails(c.details_json));
      rels.forEach((rel, idx) => {
        const target = nameToEntity.get(rel.target);
        if (!target || target.id === c.id) return;
        builtEdges.push({
          key: `${c.id}->${target.id}-${idx}`,
          fromId: c.id,
          toId: target.id,
          label: rel.label,
          style: rel.style === 'dashed' ? 'dashed' : 'solid',
        });
      });
    }

    return { groups: groupBoxes, nodeMap: positioned, edges: builtEdges, svgHeight: maxH };
  }, [characters]);

  const svgWidth = useMemo(() => {
    if (groups.length === 0) return 960;
    const last = groups[groups.length - 1];
    return last.x + last.w + 28;
  }, [groups]);

  const connectedIds = useMemo(() => {
    const set = new Set<string>();
    if (!focusId) return set;
    set.add(focusId);
    for (const e of edges) {
      if (e.fromId === focusId) set.add(e.toId);
      if (e.toId === focusId) set.add(e.fromId);
    }
    return set;
  }, [focusId, edges]);

  const selectedEntity = selectedId ? characters.find((c) => c.id === selectedId) ?? null : null;
  const selectedDetails = selectedEntity ? parseRawDetails(selectedEntity.details_json) : {};
  const selectedRelations = selectedEntity ? getRelations(selectedDetails) : [];
  const incomingRelations = useMemo(() => {
    if (!selectedEntity) return [];
    const list: Array<{ from: StoryEntity; label: string; style: 'solid' | 'dashed' }> = [];
    for (const c of characters) {
      if (c.id === selectedEntity.id) continue;
      for (const r of getRelations(parseRawDetails(c.details_json))) {
        if (r.target === selectedEntity.name) {
          list.push({ from: c, label: r.label, style: r.style === 'dashed' ? 'dashed' : 'solid' });
        }
      }
    }
    return list;
  }, [selectedEntity, characters]);

  const handleAddRelation = async () => {
    if (!selectedEntity || !newTarget || !newLabel.trim() || saving) return;
    setSaving(true);
    try {
      const nextRels: CharacterRelation[] = [
        ...selectedRelations,
        { target: newTarget, label: newLabel.trim(), style: newStyle },
      ];
      await onUpdateCharacter(selectedEntity.id, {
        details: { ...selectedDetails, relations: nextRels },
      });
      setNewTarget('');
      setNewLabel('');
      setNewStyle('solid');
    } finally {
      setSaving(false);
    }
  };

  const handleRemoveRelation = async (idx: number) => {
    if (!selectedEntity || saving) return;
    setSaving(true);
    try {
      const nextRels = selectedRelations.filter((_, i) => i !== idx);
      await onUpdateCharacter(selectedEntity.id, {
        details: { ...selectedDetails, relations: nextRels },
      });
    } finally {
      setSaving(false);
    }
  };

  const handleChangeGroup = async (nextGroup: string) => {
    if (!selectedEntity || saving) return;
    setSaving(true);
    try {
      await onUpdateCharacter(selectedEntity.id, {
        details: { ...selectedDetails, group: nextGroup },
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex flex-col lg:flex-row gap-4">
      {/* Interactive SVG Graph */}
      <div className={`flex-1 min-w-0 rounded-2xl border overflow-auto p-2 ${theme.bgElevated} ${theme.border}`}>
        <div className={`px-3 pt-1 pb-2 flex items-center justify-between text-[11px] ${theme.textMuted}`}>
          <span>点击任意人物节点高亮其关系网络并查看/增删连线</span>
          <span className="flex items-center gap-3 shrink-0">
            <span className="inline-flex items-center gap-1">
              <span className="w-5 border-t border-amber-700/70" /> 显性关系
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-5 border-t border-dashed border-amber-700/70" /> 隐性/跨线
            </span>
          </span>
        </div>

        <svg
          viewBox={`0 0 ${svgWidth} ${svgHeight}`}
          className="w-full h-auto min-w-[760px] select-none"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSelectedId(null);
          }}
        >
          <defs>
            <marker
              id="rel-arrow"
              viewBox="0 0 10 10"
              refX="8"
              refY="5"
              markerWidth="6"
              markerHeight="6"
              orient="auto-start-reverse"
            >
              <path d="M 0 0 L 10 5 L 0 10 z" fill="#8C4A27" fillOpacity="0.65" />
            </marker>
            <marker
              id="rel-arrow-active"
              viewBox="0 0 10 10"
              refX="8"
              refY="5"
              markerWidth="7"
              markerHeight="7"
              orient="auto-start-reverse"
            >
              <path d="M 0 0 L 10 5 L 0 10 z" fill="#B45309" />
            </marker>
          </defs>

          {/* Group Swimlanes */}
          {groups.map((g) => {
            const palette = getGroupPalette(
              g.name,
              groups.map((item) => item.name)
            );
            return (
              <g key={g.name}>
                <rect
                  x={g.x}
                  y={g.y}
                  width={g.w}
                  height={g.h}
                  rx={16}
                  fill={palette.bg}
                  stroke={palette.border}
                  strokeWidth={1.2}
                />
                <text
                  x={g.x + 16}
                  y={g.y + 24}
                  fontSize="12"
                  fontWeight="600"
                  fill="currentColor"
                  opacity={0.75}
                >
                  {g.name} ({g.count})
                </text>
              </g>
            );
          })}

          {/* Edges */}
          {edges.map((e) => {
            const from = nodeMap.get(e.fromId);
            const to = nodeMap.get(e.toId);
            if (!from || !to) return null;

            const isActive = focusId ? e.fromId === focusId || e.toId === focusId : false;
            const dimmed = Boolean(focusId) && !isActive;

            let x1 = from.cx;
            let y1 = from.cy;
            let x2 = to.cx;
            let y2 = to.cy;
            let d = '';
            let lx = (x1 + x2) / 2;
            let ly = (y1 + y2) / 2;

            if (from.group === to.group) {
              // Same column: curve smoothly to the right edge
              x1 = from.x + from.w;
              x2 = to.x + to.w;
              const span = Math.abs(y2 - y1);
              const offset = Math.min(72, 28 + span * 0.16);
              d = `M ${x1} ${y1} C ${x1 + offset} ${y1}, ${x2 + offset} ${y2}, ${x2} ${y2}`;
              lx = x1 + offset * 0.72;
              ly = (y1 + y2) / 2;
            } else {
              // Cross column: horizontal cubic bezier
              if (from.cx < to.cx) {
                x1 = from.x + from.w;
                x2 = to.x;
              } else {
                x1 = from.x;
                x2 = to.x + to.w;
              }
              const mx = (x1 + x2) / 2;
              d = `M ${x1} ${y1} C ${mx} ${y1}, ${mx} ${y2}, ${x2} ${y2}`;
              lx = mx;
              ly = (y1 + y2) / 2 - 4;
            }

            return (
              <g key={e.key} opacity={dimmed ? 0.1 : isActive ? 1 : 0.42}>
                <path
                  d={d}
                  fill="none"
                  stroke={isActive ? '#B45309' : '#8C4A27'}
                  strokeWidth={isActive ? 2 : 1.25}
                  strokeDasharray={e.style === 'dashed' ? '5 4' : undefined}
                  markerEnd={isActive ? 'url(#rel-arrow-active)' : 'url(#rel-arrow)'}
                />
                {isActive && (
                  <g>
                    <rect
                      x={lx - Math.max(24, e.label.length * 6.5)}
                      y={ly - 9}
                      width={Math.max(48, e.label.length * 13)}
                      height={18}
                      rx={9}
                      fill="#FFFBEB"
                      stroke="#D97706"
                      strokeWidth={0.8}
                    />
                    <text
                      x={lx}
                      y={ly + 3.5}
                      fontSize="10.5"
                      fontWeight="600"
                      textAnchor="middle"
                      fill="#92400E"
                    >
                      {e.label}
                    </text>
                  </g>
                )}
              </g>
            );
          })}

          {/* Character Nodes */}
          {Array.from(nodeMap.values()).map((n) => {
            const isSelected = selectedId === n.entity.id;
            const isConnected = connectedIds.has(n.entity.id);
            const dimmed = Boolean(focusId) && !isConnected;

            return (
              <g
                key={n.entity.id}
                transform={`translate(${n.x}, ${n.y})`}
                className="cursor-pointer"
                opacity={dimmed ? 0.28 : 1}
                onMouseEnter={() => setHoveredId(n.entity.id)}
                onMouseLeave={() => setHoveredId(null)}
                onClick={(ev) => {
                  ev.stopPropagation();
                  setSelectedId(n.entity.id);
                }}
              >
                <rect
                  width={n.w}
                  height={n.h}
                  rx={11}
                  fill={isSelected ? '#FEF3C7' : '#FFFFFF'}
                  stroke={isSelected ? '#B45309' : isConnected && focusId ? '#D97706' : '#D6CFC4'}
                  strokeWidth={isSelected ? 2.2 : 1.2}
                />
                <text
                  x={n.w / 2}
                  y={n.h / 2 + 4.5}
                  fontSize="12.5"
                  fontWeight={isSelected ? '700' : '600'}
                  textAnchor="middle"
                  fill="#1F1D1A"
                >
                  {shortLabel(n.entity.name)}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {/* Selected Character Side Panel */}
      {selectedEntity && (
        <div className={`w-full lg:w-80 shrink-0 rounded-2xl border p-4 space-y-4 ${theme.bgElevated} ${theme.border}`}>
          <div className="flex items-start justify-between gap-2">
            <div>
              <h3 className={`font-editorial text-lg font-semibold ${theme.textPrimary}`}>{selectedEntity.name}</h3>
              <span
                className={`inline-block text-[10px] px-2 py-0.5 rounded-full mt-1 ${
                  getGroupPalette(
                    getGroup(selectedDetails),
                    groups.map((item) => item.name)
                  ).badge
                }`}
              >
                {getGroup(selectedDetails)}
              </span>
            </div>
            <div className="flex items-center gap-1">
              <button
                onClick={() => onJumpToEdit(selectedEntity)}
                title="编辑完整人物卡片"
                className={`p-1.5 rounded-lg ${theme.bgHover} ${theme.textMuted}`}
              >
                <Edit3 className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => setSelectedId(null)}
                className={`p-1.5 rounded-lg ${theme.bgHover} ${theme.textMuted}`}
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {selectedEntity.summary && (
            <p className={`text-xs leading-relaxed ${theme.textSecondary}`}>{selectedEntity.summary}</p>
          )}

          <div>
            <label className={`block text-[10px] font-semibold uppercase tracking-wider mb-1 ${theme.textMuted}`}>
              所属阵营 / 分组
            </label>
            <select
              value={getGroup(selectedDetails)}
              onChange={(e) => handleChangeGroup(e.target.value)}
              className={`w-full px-2.5 py-1.5 rounded-lg border text-xs outline-none ${theme.inputBg} ${theme.border} ${theme.textPrimary}`}
            >
              {Array.from(new Set([...groups.map((g) => g.name), '未分组'])).map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </select>
          </div>

          {/* Outgoing Relations */}
          <div className="space-y-2">
            <div className={`text-[10px] font-semibold uppercase tracking-wider ${theme.textMuted}`}>
              关系连线（{selectedRelations.length + incomingRelations.length}）
            </div>
            <div className="space-y-1.5 max-h-48 overflow-y-auto">
              {selectedRelations.map((r, idx) => (
                <div
                  key={`${r.target}-${idx}`}
                  className={`flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg border text-xs ${theme.bgPanel} ${theme.border}`}
                >
                  <div className="min-w-0">
                    <span className={theme.textMuted}>→ </span>
                    <span className={`font-medium ${theme.textPrimary}`}>{shortLabel(r.target)}</span>
                    <span className={`ml-1.5 text-[11px] ${theme.textSecondary}`}>({r.label})</span>
                  </div>
                  <button
                    onClick={() => handleRemoveRelation(idx)}
                    title="移除关系"
                    className="p-0.5 text-red-500/70 hover:text-red-500 shrink-0"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              ))}
              {incomingRelations.map((r, idx) => (
                <div
                  key={`in-${r.from.id}-${idx}`}
                  onClick={() => setSelectedId(r.from.id)}
                  className={`px-2.5 py-1.5 rounded-lg border text-xs cursor-pointer ${theme.bgPanel} ${theme.border} ${theme.bgHover}`}
                >
                  <span className={theme.textMuted}>← </span>
                  <span className={`font-medium ${theme.textPrimary}`}>{shortLabel(r.from.name)}</span>
                  <span className={`ml-1.5 text-[11px] ${theme.textSecondary}`}>({r.label})</span>
                </div>
              ))}
            </div>
          </div>

          {/* Add Relation Form */}
          <div className={`pt-3 border-t ${theme.border} space-y-2`}>
            <div className={`text-[10px] font-semibold uppercase tracking-wider ${theme.textMuted}`}>
              新增人物关系
            </div>
            <select
              value={newTarget}
              onChange={(e) => setNewTarget(e.target.value)}
              className={`w-full px-2.5 py-1.5 rounded-lg border text-xs outline-none ${theme.inputBg} ${theme.border} ${theme.textPrimary}`}
            >
              <option value="">选择关联人物…</option>
              {characters
                .filter((c) => c.id !== selectedEntity.id)
                .map((c) => (
                  <option key={c.id} value={c.name}>
                    {c.name}
                  </option>
                ))}
            </select>
            <div className="flex gap-1.5">
              <input
                value={newLabel}
                onChange={(e) => setNewLabel(e.target.value)}
                placeholder="关系说明（如：同牢/宿敌）"
                className={`flex-1 px-2.5 py-1.5 rounded-lg border text-xs outline-none ${theme.inputBg} ${theme.border} ${theme.textPrimary}`}
              />
              <select
                value={newStyle}
                onChange={(e) => setNewStyle(e.target.value as 'solid' | 'dashed')}
                className={`px-2 py-1.5 rounded-lg border text-xs outline-none ${theme.inputBg} ${theme.border} ${theme.textSecondary}`}
              >
                <option value="solid">实线</option>
                <option value="dashed">虚线</option>
              </select>
            </div>
            <button
              onClick={handleAddRelation}
              disabled={!newTarget || !newLabel.trim() || saving}
              className={`w-full py-1.5 rounded-lg text-xs font-medium flex items-center justify-center gap-1 disabled:opacity-40 ${theme.accent}`}
            >
              <Plus className="w-3.5 h-3.5" /> 添加关系
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
