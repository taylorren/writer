export type ProjectType = 'novel' | 'article';
export type DocumentKind = 'chapter' | 'scene' | 'section' | 'note';
export type DocumentStatus = 'draft' | 'revising' | 'final';
export type EntityCategory = 'character' | 'location' | 'item' | 'lore' | 'research' | 'thread';
export type ViewMode = 'write' | 'outline' | 'bible';
export type ThemeMode = 'paper' | 'sepia' | 'ink';

export interface Project {
  id: string;
  title: string;
  type: ProjectType;
  genre: string;
  synopsis: string;
  target_words: number;
  daily_goal: number;
  total_words?: number;
  document_count?: number;
  created_at: string;
  updated_at: string;
}

export interface DocumentItem {
  id: string;
  project_id: string;
  parent_id: string | null;
  title: string;
  kind: DocumentKind;
  content: string;
  synopsis: string;
  status: DocumentStatus;
  target_words: number;
  word_count: number;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export interface StoryEntity {
  id: string;
  project_id: string;
  category: EntityCategory;
  name: string;
  summary: string;
  details_json: string;
  tags: string;
  sort_order?: number;
  created_at: string;
  updated_at: string;
}

export interface WorkspaceData {
  project: Project;
  documents: DocumentItem[];
  entities: StoryEntity[];
  todayWords: number;
  yesterdayWords?: number;
  recentSessions?: Array<{ date: string; words: number }>;
}
