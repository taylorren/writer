import React, { useEffect, useState, useRef, useCallback } from 'react';
import { api } from './api';
import { THEMES, countWordsClient } from './theme';
import type {
  DocumentItem,
  DocumentKind,
  EntityCategory,
  Project,
  ProjectType,
  StoryEntity,
  ThemeMode,
  ViewMode,
} from './types';
import { TopBar } from './components/TopBar';
import { LeftNavRail } from './components/LeftNavRail';
import { BinderSidebar } from './components/BinderSidebar';
import { WritingCardsView } from './components/WritingCardsView';
import { EditorPane } from './components/EditorPane';
import { OutlineView } from './components/OutlineView';
import { StoryBibleView } from './components/StoryBibleView';
import { InspectorPane } from './components/InspectorPane';
import { NewProjectModal } from './components/NewProjectModal';
import { QuickIdeaModal } from './components/QuickIdeaModal';
import { ProjectSettingsModal } from './components/ProjectSettingsModal';
import { ExportMarkdownModal } from './components/ExportMarkdownModal';

export const App: React.FC = () => {
  const [projects, setProjects] = useState<Project[]>([]);
  const [activeProject, setActiveProject] = useState<Project | null>(null);
  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [entities, setEntities] = useState<StoryEntity[]>([]);
  const [todayWords, setTodayWords] = useState(0);
  const [yesterdayWords, setYesterdayWords] = useState(0);
  const [recentSessions, setRecentSessions] = useState<Array<{ date: string; words: number }>>([]);
  const [activeDocId, setActiveDocId] = useState<string | null>(null);

  const [viewMode, setViewMode] = useState<ViewMode>(() => {
    const saved = localStorage.getItem('inkwell_view_mode');
    return saved === 'bible' || saved === 'outline' || saved === 'write' ? saved : 'bible';
  });
  const [bibleCategory, setBibleCategory] = useState<EntityCategory>(() => {
    const saved = localStorage.getItem('inkwell_bible_cat');
    return saved === 'character' ||
      saved === 'location' ||
      saved === 'item' ||
      saved === 'lore' ||
      saved === 'research' ||
      saved === 'thread'
      ? saved
      : 'character';
  });
  const [themeMode, setThemeMode] = useState<ThemeMode>(() => {
    const saved = localStorage.getItem('inkwell_theme');
    return saved === 'sepia' || saved === 'ink' ? saved : 'paper';
  });
  const [focusMode, setFocusMode] = useState(false);
  const [showLeft, setShowLeft] = useState(() => localStorage.getItem('inkwell_show_left') !== 'false');
  const [showRight, setShowRight] = useState(() => localStorage.getItem('inkwell_show_right') !== 'false');
  const [rightTab, setRightTab] = useState<'ref' | 'checks'>('ref');
  const [checksRunAt, setChecksRunAt] = useState<number | null>(null);
  const [newModalOpen, setNewModalOpen] = useState(false);
  const [quickTitle, setQuickTitle] = useState('');
  const [quickType, setQuickType] = useState<ProjectType>('novel');
  const [quickCreating, setQuickCreating] = useState(false);
  const [quickIdeaOpen, setQuickIdeaOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [exportModalOpen, setExportModalOpen] = useState(false);
  const [saveStatus, setSaveStatus] = useState<'saved' | 'saving' | 'unsaved' | 'error'>('saved');
  const [writingDeckIds, setWritingDeckIds] = useState<string[]>([]);
  const [writeSubView, setWriteSubView] = useState<'editor' | 'cards'>('editor');
  const [jumpSelection, setJumpSelection] = useState<{ docId: string; start: number; end: number; ts: number } | null>(null);
  const [loading, setLoading] = useState(true);

  const docSaveTimerRef = useRef<number | null>(null);
  const pendingDocPatchRef = useRef<{ docId: string; patch: Record<string, unknown> } | null>(null);
  const projectSaveTimerRef = useRef<number | null>(null);
  const pendingProjectPatchRef = useRef<{ projectId: string; patch: Partial<Project> } | null>(null);

  const theme = THEMES[themeMode];

  useEffect(() => {
    localStorage.setItem('inkwell_theme', themeMode);
  }, [themeMode]);

  useEffect(() => {
    localStorage.setItem('inkwell_view_mode', viewMode);
  }, [viewMode]);

  useEffect(() => {
    if (activeDocId) localStorage.setItem('inkwell_active_doc_id', activeDocId);
  }, [activeDocId]);

  useEffect(() => {
    localStorage.setItem('inkwell_bible_cat', bibleCategory);
  }, [bibleCategory]);

  useEffect(() => {
    localStorage.setItem('inkwell_show_left', String(showLeft));
  }, [showLeft]);

  useEffect(() => {
    localStorage.setItem('inkwell_show_right', String(showRight));
  }, [showRight]);

  const loadWorkspace = useCallback(async (projectId: string) => {
    const ws = await api.getWorkspace(projectId);
    setActiveProject(ws.project);
    setDocuments(ws.documents);
    setEntities(ws.entities);
    setTodayWords(ws.todayWords);
    setYesterdayWords(ws.yesterdayWords ?? 0);
    setRecentSessions(ws.recentSessions ?? []);
    localStorage.setItem('inkwell_project_id', projectId);

    const savedDocId = localStorage.getItem('inkwell_active_doc_id');
    const restoredDoc = savedDocId ? ws.documents.find((d) => d.id === savedDocId) : null;
    const firstDraftable =
      restoredDoc || ws.documents.find((d) => d.kind === 'scene' || d.kind === 'section') || ws.documents[0] || null;
    setActiveDocId(firstDraftable ? firstDraftable.id : null);

    try {
      const savedDeck = JSON.parse(localStorage.getItem(`inkwell_deck_${projectId}`) || '[]');
      setWritingDeckIds(Array.isArray(savedDeck) ? savedDeck : []);
    } catch {
      setWritingDeckIds([]);
    }
  }, []);

  const refreshProjects = useCallback(async (preferredId?: string) => {
    const list = await api.listProjects();
    setProjects(list);
    const targetId =
      preferredId && list.some((p) => p.id === preferredId)
        ? preferredId
        : localStorage.getItem('inkwell_project_id') &&
          list.some((p) => p.id === localStorage.getItem('inkwell_project_id'))
          ? (localStorage.getItem('inkwell_project_id') as string)
          : list[0]?.id;

    if (targetId) {
      await loadWorkspace(targetId);
    } else {
      setActiveProject(null);
      setDocuments([]);
      setEntities([]);
      setActiveDocId(null);
    }
  }, [loadWorkspace]);

  useEffect(() => {
    refreshProjects()
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [refreshProjects]);

  const flushSaveNow = useCallback(async () => {
    const pendingDoc = pendingDocPatchRef.current;
    const pendingProj = pendingProjectPatchRef.current;

    if (docSaveTimerRef.current) {
      window.clearTimeout(docSaveTimerRef.current);
      docSaveTimerRef.current = null;
    }
    if (projectSaveTimerRef.current) {
      window.clearTimeout(projectSaveTimerRef.current);
      projectSaveTimerRef.current = null;
    }

    if (!pendingDoc && !pendingProj) {
      // Even if nothing is queued, force-save current activeDoc so clicking "保存" gives peace of mind
      const cur = documents.find((d) => d.id === activeDocId);
      if (!cur) return;
      setSaveStatus('saving');
      try {
        const res = await api.updateDocument(cur.id, {
          title: cur.title,
          content: cur.content,
          synopsis: cur.synopsis,
          status: cur.status,
        });
        setTodayWords(res.todayWords);
        setSaveStatus('saved');
      } catch {
        setSaveStatus('error');
      }
      return;
    }

    setSaveStatus('saving');
    try {
      if (pendingDoc) {
        pendingDocPatchRef.current = null;
        const res = await api.updateDocument(pendingDoc.docId, pendingDoc.patch);
        setTodayWords(res.todayWords);
      }
      if (pendingProj) {
        pendingProjectPatchRef.current = null;
        await api.updateProject(pendingProj.projectId, pendingProj.patch);
      }
      setSaveStatus('saved');
    } catch {
      setSaveStatus('error');
    }
  }, [activeDocId, documents]);

  // Keyboard shortcuts: Ctrl/Cmd+\ for Focus Mode, Ctrl/Cmd+S for immediate save
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === '\\') {
        e.preventDefault();
        setFocusMode((f) => !f);
      } else if ((e.metaKey || e.ctrlKey) && e.shiftKey && e.key.toLowerCase() === 'i') {
        e.preventDefault();
        setQuickIdeaOpen((o) => !o);
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        flushSaveNow();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [flushSaveNow]);

  const activeDoc = documents.find((d) => d.id === activeDocId) ?? null;

  const handleUpdateDoc = (
    docId: string,
    patch: Partial<Pick<DocumentItem, 'title' | 'content' | 'synopsis' | 'status' | 'target_words' | 'parent_id' | 'kind'>>
  ) => {
    setDocuments((prev) =>
      prev.map((d) => {
        if (d.id !== docId) return d;
        const nextContent = patch.content !== undefined ? patch.content : d.content;
        return {
          ...d,
          ...patch,
          word_count: patch.content !== undefined ? countWordsClient(nextContent) : d.word_count,
        };
      })
    );

    setSaveStatus('unsaved');
    if (docSaveTimerRef.current) window.clearTimeout(docSaveTimerRef.current);

    const prevPending = pendingDocPatchRef.current;
    const mergedPatch =
      prevPending && prevPending.docId === docId ? { ...prevPending.patch, ...patch } : { ...patch };
    pendingDocPatchRef.current = { docId, patch: mergedPatch };

    docSaveTimerRef.current = window.setTimeout(async () => {
      const toSend = pendingDocPatchRef.current;
      pendingDocPatchRef.current = null;
      if (!toSend) return;
      setSaveStatus('saving');
      try {
        const res = await api.updateDocument(toSend.docId, toSend.patch);
        setTodayWords(res.todayWords);
        setSaveStatus('saved');
      } catch {
        setSaveStatus('error');
      }
    }, 450);
  };

  const handleUpdateProject = (patch: Partial<Project>) => {
    if (!activeProject) return;
    const projectId = activeProject.id;
    setActiveProject((prev) => (prev ? { ...prev, ...patch } : prev));
    setProjects((prev) => prev.map((p) => (p.id === projectId ? { ...p, ...patch } : p)));

    setSaveStatus('unsaved');
    if (projectSaveTimerRef.current) window.clearTimeout(projectSaveTimerRef.current);

    const prevProj = pendingProjectPatchRef.current;
    const mergedProj =
      prevProj && prevProj.projectId === projectId ? { ...prevProj.patch, ...patch } : { ...patch };
    pendingProjectPatchRef.current = { projectId, patch: mergedProj };

    projectSaveTimerRef.current = window.setTimeout(async () => {
      const toSend = pendingProjectPatchRef.current;
      pendingProjectPatchRef.current = null;
      if (!toSend) return;
      setSaveStatus('saving');
      try {
        await api.updateProject(toSend.projectId, toSend.patch);
        setSaveStatus('saved');
      } catch {
        setSaveStatus('error');
      }
    }, 450);
  };

  const handleCreateProject = async (data: {
    title: string;
    type: ProjectType;
    genre: string;
    synopsis: string;
    target_words: number;
    daily_goal: number;
  }) => {
    const created = await api.createProject(data);
    await refreshProjects(created.id);
  };

  const handleDeleteProject = async () => {
    if (!activeProject) return;
    await api.deleteProject(activeProject.id);
    localStorage.removeItem('inkwell_project_id');
    await refreshProjects();
  };

  const handleCreateDoc = async (kind: DocumentKind, parentId: string | null = null) => {
    if (!activeProject) return;
    const defaultTitle =
      kind === 'chapter'
        ? '新章节分组'
        : kind === 'note'
          ? '随手笔记'
          : '新片段';

    const created = await api.createDocument(activeProject.id, {
      parent_id: parentId,
      title: defaultTitle,
      kind,
      target_words: kind === 'chapter' ? 2500 : kind === 'note' ? 0 : 800,
    });
    setDocuments((prev) => [...prev, created]);
    setActiveDocId(created.id);
  };

  const handleDeleteDoc = async (docId: string) => {
    await api.deleteDocument(docId);
    setDocuments((prev) => {
      const next = prev.filter((d) => d.id !== docId && d.parent_id !== docId);
      if (activeDocId === docId) {
        setActiveDocId(next[0]?.id ?? null);
      }
      return next;
    });
  };

  const handleMoveDoc = async (docId: string, direction: 'up' | 'down') => {
    if (!activeProject) return;
    const target = documents.find((d) => d.id === docId);
    if (!target) return;

    const siblings = documents.filter(
      (d) => d.parent_id === target.parent_id && (target.kind === 'note' ? d.kind === 'note' : d.kind !== 'note')
    );
    const idx = siblings.findIndex((d) => d.id === docId);
    const swapIdx = direction === 'up' ? idx - 1 : idx + 1;
    if (swapIdx < 0 || swapIdx >= siblings.length) return;

    const reorderedSiblings = [...siblings];
    const [moved] = reorderedSiblings.splice(idx, 1);
    reorderedSiblings.splice(swapIdx, 0, moved);

    // Rebuild full flat order
    const siblingIds = new Set(reorderedSiblings.map((s) => s.id));
    let ptr = 0;
    const nextDocs = documents.map((d) => (siblingIds.has(d.id) ? reorderedSiblings[ptr++] : d));
    const payload = nextDocs.map((d, i) => ({ id: d.id, sort_order: i, parent_id: d.parent_id }));

    setDocuments(nextDocs.map((d, i) => ({ ...d, sort_order: i })));
    await api.reorderDocuments(activeProject.id, payload);
  };

  const handleCreateEntity = async (data: {
    category: EntityCategory;
    name: string;
    summary: string;
    details: Record<string, string>;
    tags: string;
  }) => {
    if (!activeProject) return;
    const created = await api.createEntity(activeProject.id, data);
    setEntities((prev) => [...prev, created]);
  };

  const handleUpdateEntity = async (
    id: string,
    data: {
      category?: EntityCategory;
      name?: string;
      summary?: string;
      details?: Record<string, unknown>;
      tags?: string;
    }
  ) => {
    const updated = await api.updateEntity(id, data);
    setEntities((prev) => prev.map((e) => (e.id === id ? updated : e)));
  };

  const handleDeleteEntity = async (id: string) => {
    await api.deleteEntity(id);
    setEntities((prev) => prev.filter((e) => e.id !== id));
  };

  const updateWritingDeck = (updater: (prev: string[]) => string[]) => {
    if (!activeProject) return;
    setWritingDeckIds((prev) => {
      const next = updater(prev);
      localStorage.setItem(`inkwell_deck_${activeProject.id}`, JSON.stringify(next));
      return next;
    });
  };

  const handleMoveEntity = async (id: string, direction: 'up' | 'down') => {
    if (!activeProject) return;
    const target = entities.find((e) => e.id === id);
    if (!target) return;

    const siblings = entities.filter((e) => e.category === target.category);
    const idx = siblings.findIndex((e) => e.id === id);
    const swapIdx = direction === 'up' ? idx - 1 : idx + 1;
    if (swapIdx < 0 || swapIdx >= siblings.length) return;

    const reordered = [...siblings];
    const [moved] = reordered.splice(idx, 1);
    reordered.splice(swapIdx, 0, moved);

    const siblingIds = new Set(reordered.map((s) => s.id));
    let ptr = 0;
    const nextEntities = entities.map((e) => (siblingIds.has(e.id) ? reordered[ptr++] : e));
    const payload = reordered.map((e, i) => ({ id: e.id, sort_order: i }));

    setEntities(nextEntities);
    await api.reorderEntities(activeProject.id, payload);
  };

  if (loading) {
    return (
      <div className={`h-screen w-screen flex items-center justify-center ${theme.bgApp} ${theme.textMuted}`}>
        正在加载墨井工坊…
      </div>
    );
  }

  return (
    <div className={`h-screen w-screen flex flex-col overflow-hidden ${theme.bgApp} ${theme.textPrimary}`}>
      <TopBar
        projects={projects}
        activeProject={activeProject}
        viewMode={viewMode}
        themeMode={themeMode}
        setThemeMode={setThemeMode}
        theme={theme}
        focusMode={focusMode}
        setFocusMode={setFocusMode}
        showLeft={showLeft}
        setShowLeft={setShowLeft}
        showRight={showRight}
        setShowRight={setShowRight}
        saveStatus={saveStatus}
        onSaveNow={flushSaveNow}
        onSelectProject={(id) => loadWorkspace(id)}
        onNewProject={() => setNewModalOpen(true)}
        onQuickIdea={() => setQuickIdeaOpen(true)}
      />

      {!activeProject ? (
        <div className="flex-1 flex flex-col items-center justify-center p-6">
          <div className={`w-full max-w-md rounded-2xl border p-6 shadow-sm ${theme.bgElevated} ${theme.border}`}>
            <h1 className="font-editorial text-2xl font-semibold mb-1">开始一部新作品</h1>
            <p className={`text-xs mb-5 ${theme.textMuted}`}>
              选择体裁并输入标题，立即进入设定集、大纲与写作区。
            </p>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (quickCreating) return;
                setQuickCreating(true);
                try {
                  await handleCreateProject({
                    title: quickTitle.trim() || (quickType === 'novel' ? '未命名小说' : '未命名文章'),
                    type: quickType,
                    genre: '',
                    synopsis: '',
                    target_words: quickType === 'novel' ? 50000 : 2000,
                    daily_goal: quickType === 'novel' ? 1000 : 500,
                  });
                  setQuickTitle('');
                } finally {
                  setQuickCreating(false);
                }
              }}
              className="space-y-4"
            >
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setQuickType('novel')}
                  className={`p-3 rounded-xl border text-left text-xs transition ${quickType === 'novel' ? `${theme.accentSoft} border-current font-semibold` : `${theme.border} ${theme.bgHover}`
                    }`}
                >
                  小说 / 长篇
                  <span className={`block text-[11px] font-normal mt-0.5 ${theme.textMuted}`}>分章、场景与设定集</span>
                </button>
                <button
                  type="button"
                  onClick={() => setQuickType('article')}
                  className={`p-3 rounded-xl border text-left text-xs transition ${quickType === 'article' ? `${theme.accentSoft} border-current font-semibold` : `${theme.border} ${theme.bgHover}`
                    }`}
                >
                  文章 / 随笔
                  <span className={`block text-[11px] font-normal mt-0.5 ${theme.textMuted}`}>分段、论点与资料库</span>
                </button>
              </div>

              <input
                autoFocus
                value={quickTitle}
                onChange={(e) => setQuickTitle(e.target.value)}
                placeholder={quickType === 'novel' ? '输入小说书名（留空则创建“未命名小说”）' : '输入文章标题（留空则创建“未命名文章”）'}
                className={`w-full px-3 py-2.5 rounded-xl border text-sm outline-none ${theme.inputBg} ${theme.border} ${theme.textPrimary}`}
              />

              <button
                type="submit"
                disabled={quickCreating}
                className={`w-full py-2.5 rounded-xl text-sm font-medium transition disabled:opacity-50 ${theme.accent}`}
              >
                {quickCreating ? '正在创建…' : '立即进入工作台'}
              </button>
            </form>
          </div>
        </div>
      ) : (
        <div className="flex-1 flex min-h-0 overflow-hidden">
          {!focusMode && (
            <LeftNavRail
              projectType={activeProject.type}
              viewMode={viewMode}
              setViewMode={setViewMode}
              onRunChecks={() => {
                setShowRight(true);
                setRightTab('checks');
                setChecksRunAt(Date.now());
              }}
              onOpenSettings={() => setSettingsOpen(true)}
              theme={theme}
            />
          )}

          {viewMode === 'write' && showLeft && !focusMode && (
            <BinderSidebar
              project={activeProject}
              documents={documents}
              activeDocId={activeDocId}
              onSelectDoc={(id) => {
                setActiveDocId(id);
                setWriteSubView('editor');
              }}
              onJumpToNote={(docId, start, end) => {
                setActiveDocId(docId);
                setWriteSubView('editor');
                setJumpSelection({ docId, start, end, ts: Date.now() });
              }}
              onCreateDoc={handleCreateDoc}
              onDeleteDoc={handleDeleteDoc}
              onMoveDoc={handleMoveDoc}
              onOpenExportModal={() => setExportModalOpen(true)}
              todayWords={todayWords}
              yesterdayWords={yesterdayWords}
              recentSessions={recentSessions}
              theme={theme}
            />
          )}

          {viewMode === 'write' &&
            (writeSubView === 'cards' && !focusMode ? (
              <WritingCardsView
                documents={documents}
                activeDocId={activeDocId}
                deckIds={writingDeckIds}
                onOpenDoc={(id) => {
                  setActiveDocId(id);
                  setWriteSubView('editor');
                }}
                onAddToDeck={(id) =>
                  updateWritingDeck((prev) => (prev.includes(id) ? prev : [...prev, id]))
                }
                onAddAllToDeck={() =>
                  updateWritingDeck((prev) => {
                    const existing = new Set(prev);
                    const rest = documents
                      .filter((d) => d.kind !== 'note' && !existing.has(d.id))
                      .map((d) => d.id);
                    return [...prev, ...rest];
                  })
                }
                onRemoveFromDeck={(id) =>
                  updateWritingDeck((prev) => prev.filter((item) => item !== id))
                }
                onMoveDeckItem={(id, dir) =>
                  updateWritingDeck((prev) => {
                    const idx = prev.indexOf(id);
                    const swap = dir === 'left' ? idx - 1 : idx + 1;
                    if (idx < 0 || swap < 0 || swap >= prev.length) return prev;
                    const copy = [...prev];
                    const [m] = copy.splice(idx, 1);
                    copy.splice(swap, 0, m);
                    return copy;
                  })
                }
                onCreateScene={() => handleCreateDoc(activeProject.type === 'article' ? 'section' : 'scene', null)}
                theme={theme}
              />
            ) : (
              <EditorPane
                doc={activeDoc}
                entities={entities}
                onChangeDoc={(patch) => activeDoc && handleUpdateDoc(activeDoc.id, patch)}
                onShowCards={() => setWriteSubView('cards')}
                jumpSelection={jumpSelection}
                saveStatus={saveStatus}
                onSaveNow={flushSaveNow}
                focusMode={focusMode}
                theme={theme}
              />
            ))}

          {viewMode === 'outline' && (
            <OutlineView
              project={activeProject}
              documents={documents}
              onOpenDoc={(id) => {
                setActiveDocId(id);
                setViewMode('write');
              }}
              onUpdateDoc={handleUpdateDoc}
              onMoveDoc={handleMoveDoc}
              onCreateDoc={handleCreateDoc}
              theme={theme}
            />
          )}

          {viewMode === 'bible' && (
            <StoryBibleView
              project={activeProject}
              documents={documents}
              entities={entities}
              activeCat={bibleCategory}
              setActiveCat={setBibleCategory}
              onCreateEntity={handleCreateEntity}
              onUpdateEntity={handleUpdateEntity}
              onDeleteEntity={handleDeleteEntity}
              onMoveEntity={handleMoveEntity}
              onOpenDoc={(docId) => {
                setActiveDocId(docId);
                setViewMode('write');
              }}
              theme={theme}
            />
          )}

          {showRight && !focusMode && (
            <InspectorPane
              project={activeProject}
              documents={documents}
              entities={entities}
              activeTab={rightTab}
              setActiveTab={setRightTab}
              checksRunAt={checksRunAt}
              onRunChecks={() => setChecksRunAt(Date.now())}
              onJumpToDoc={(docId) => {
                setActiveDocId(docId);
                setViewMode('write');
              }}
              onOpenBible={() => setViewMode('bible')}
              onCreateEntity={handleCreateEntity}
              onUpdateEntity={handleUpdateEntity}
              theme={theme}
            />
          )}
        </div>
      )}

      <NewProjectModal
        open={newModalOpen}
        onClose={() => setNewModalOpen(false)}
        onCreate={handleCreateProject}
        theme={theme}
      />

      {activeProject && (
        <>
          <QuickIdeaModal
            open={quickIdeaOpen}
            projectType={activeProject.type}
            onClose={() => setQuickIdeaOpen(false)}
            onSave={handleCreateEntity}
            theme={theme}
          />
          <ProjectSettingsModal
            open={settingsOpen}
            project={activeProject}
            onClose={() => setSettingsOpen(false)}
            onUpdateProject={handleUpdateProject}
            onDeleteProject={handleDeleteProject}
            theme={theme}
          />
          <ExportMarkdownModal
            open={exportModalOpen}
            project={activeProject}
            documents={documents}
            activeDocId={activeDocId}
            onClose={() => setExportModalOpen(false)}
            onFlushSave={flushSaveNow}
            theme={theme}
          />
        </>
      )}
    </div>
  );
};
