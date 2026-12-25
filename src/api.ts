import type {
  DocumentItem,
  DocumentKind,
  DocumentStatus,
  EntityCategory,
  Project,
  ProjectType,
  StoryEntity,
  WorkspaceData,
} from './types';

async function request<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error || `Request failed (${res.status})`);
  }
  return res.json();
}

export const api = {
  listProjects: () => request<Project[]>('/api/projects'),

  createProject: (payload: {
    title: string;
    type: ProjectType;
    genre?: string;
    synopsis?: string;
    target_words?: number;
    daily_goal?: number;
  }) =>
    request<Project>('/api/projects', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateProject: (id: string, payload: Partial<Project>) =>
    request<Project>(`/api/projects/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  deleteProject: (id: string) =>
    request<{ deleted: boolean }>(`/api/projects/${id}`, { method: 'DELETE' }),

  getWorkspace: (projectId: string) =>
    request<WorkspaceData>(`/api/projects/${projectId}/workspace`),

  createDocument: (
    projectId: string,
    payload: {
      parent_id?: string | null;
      title: string;
      kind: DocumentKind;
      content?: string;
      synopsis?: string;
      status?: DocumentStatus;
      target_words?: number;
    }
  ) =>
    request<DocumentItem>(`/api/projects/${projectId}/documents`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateDocument: (
    id: string,
    payload: Partial<Pick<DocumentItem, 'title' | 'content' | 'synopsis' | 'status' | 'target_words' | 'sort_order' | 'parent_id' | 'kind'>>
  ) =>
    request<{ document: DocumentItem; todayWords: number }>(`/api/documents/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  reorderDocuments: (
    projectId: string,
    items: Array<{ id: string; sort_order: number; parent_id: string | null }>
  ) =>
    request<DocumentItem[]>(`/api/projects/${projectId}/documents/reorder`, {
      method: 'POST',
      body: JSON.stringify({ items }),
    }),

  deleteDocument: (id: string) =>
    request<{ deleted: boolean }>(`/api/documents/${id}`, { method: 'DELETE' }),

  createEntity: (
    projectId: string,
    payload: {
      category: EntityCategory;
      name: string;
      summary?: string;
      details?: Record<string, string>;
      tags?: string;
    }
  ) =>
    request<StoryEntity>(`/api/projects/${projectId}/entities`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateEntity: (
    id: string,
    payload: {
      category?: EntityCategory;
      name?: string;
      summary?: string;
      details?: Record<string, unknown>;
      tags?: string;
    }
  ) =>
    request<StoryEntity>(`/api/entities/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  deleteEntity: (id: string) =>
    request<{ deleted: boolean }>(`/api/entities/${id}`, { method: 'DELETE' }),

  reorderEntities: (projectId: string, items: Array<{ id: string; sort_order: number }>) =>
    request<StoryEntity[]>(`/api/projects/${projectId}/entities/reorder`, {
      method: 'POST',
      body: JSON.stringify({ items }),
    }),

  exportUrl: (
    projectId: string,
    format: 'markdown' | 'json',
    includeNotes = false,
    docIds?: string[]
  ) => {
    const params = new URLSearchParams({
      format,
      includeNotes: String(includeNotes),
    });
    if (docIds && docIds.length > 0) {
      params.set('docIds', docIds.join(','));
    }
    return `/api/projects/${projectId}/export?${params.toString()}`;
  },

  uploadImage: async (file: File): Promise<{ url: string; originalName: string }> => {
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(new Error('Failed to read image file'));
      reader.readAsDataURL(file);
    });
    return request<{ url: string; originalName: string }>('/api/upload', {
      method: 'POST',
      body: JSON.stringify({ filename: file.name, dataUrl }),
    });
  },
};
