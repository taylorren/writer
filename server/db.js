import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dataDir = path.resolve(__dirname, '..', 'data');

if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

export const dbPath = path.join(dataDir, 'inkwell.db');
export const db = new DatabaseSync(dbPath);

db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');

db.exec(`
  CREATE TABLE IF NOT EXISTS projects (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    type TEXT NOT NULL CHECK(type IN ('novel', 'article')),
    genre TEXT DEFAULT '',
    synopsis TEXT DEFAULT '',
    target_words INTEGER DEFAULT 50000,
    daily_goal INTEGER DEFAULT 1000,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS documents (
    id TEXT PRIMARY KEY,
    project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    parent_id TEXT REFERENCES documents(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    kind TEXT NOT NULL CHECK(kind IN ('chapter', 'scene', 'section', 'note')),
    content TEXT DEFAULT '',
    synopsis TEXT DEFAULT '',
    status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('draft', 'revising', 'final')),
    target_words INTEGER DEFAULT 0,
    word_count INTEGER DEFAULT 0,
    sort_order INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS story_entities (
    id TEXT PRIMARY KEY,
    project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    category TEXT NOT NULL CHECK(category IN ('character', 'location', 'item', 'lore', 'research', 'thread')),
    name TEXT NOT NULL,
    summary TEXT DEFAULT '',
    details_json TEXT DEFAULT '{}',
    tags TEXT DEFAULT '',
    sort_order INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS writing_sessions (
    id TEXT PRIMARY KEY,
    project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    date TEXT NOT NULL,
    words_written INTEGER NOT NULL DEFAULT 0,
    UNIQUE(project_id, date)
  );
`);

// Safe migration: ensure story_entities allows 'item' category
const entitiesTable = db
  .prepare("SELECT sql FROM sqlite_master WHERE type='table' AND name='story_entities'")
  .get();
if (entitiesTable && !entitiesTable.sql.includes("'item'")) {
  db.exec(`
    PRAGMA foreign_keys = OFF;
    BEGIN;
    CREATE TABLE story_entities_new (
      id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
      category TEXT NOT NULL CHECK(category IN ('character', 'location', 'item', 'lore', 'research', 'thread')),
      name TEXT NOT NULL,
      summary TEXT DEFAULT '',
      details_json TEXT DEFAULT '{}',
      tags TEXT DEFAULT '',
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    INSERT INTO story_entities_new (id, project_id, category, name, summary, details_json, tags, created_at, updated_at)
      SELECT id, project_id, category, name, summary, details_json, tags, created_at, updated_at FROM story_entities;
    DROP TABLE story_entities;
    ALTER TABLE story_entities_new RENAME TO story_entities;
    COMMIT;
    PRAGMA foreign_keys = ON;
  `);
}

// Safe migration: ensure story_entities has sort_order column
const entityCols = db.prepare("PRAGMA table_info('story_entities')").all();
if (!entityCols.some((c) => c.name === 'sort_order')) {
  db.exec('ALTER TABLE story_entities ADD COLUMN sort_order INTEGER NOT NULL DEFAULT 0;');
}

/**
 * Count words in prose or markdown text (CJK-aware: each Han character counts as 1 word,
 * and whitespace-delimited Latin/numeric tokens count as 1 word each).
 */
export function countWords(text) {
  if (!text || typeof text !== 'string') return 0;
  const cleaned = text
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/[#*_`~>\[\]()]/g, ' ')
    .trim();
  if (!cleaned) return 0;

  const cjkMatches = cleaned.match(/[\u4e00-\u9fff\u3400-\u4dbf\uf900-\ufaff]/g);
  const cjkCount = cjkMatches ? cjkMatches.length : 0;
  const withoutCjk = cleaned.replace(/[\u4e00-\u9fff\u3400-\u4dbf\uf900-\ufaff]/g, ' ').trim();
  const latinCount = withoutCjk ? withoutCjk.split(/\s+/).filter(Boolean).length : 0;

  return cjkCount + latinCount;
}

export function todayISO() {
  return new Date().toISOString().slice(0, 10);
}
