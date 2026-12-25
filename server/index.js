import express from 'express';
import cors from 'cors';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomUUID } from 'node:crypto';
import { db, dbPath, countWords, todayISO } from './db.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const uploadsDir = path.resolve(__dirname, '..', 'data', 'uploads');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

const app = express();
const PORT = Number(process.env.PORT) || 3001;

app.use(cors());
app.use(express.json({ limit: '50mb' }));
app.use('/uploads', express.static(uploadsDir));

app.post('/api/upload', (req, res) => {
  const { filename = 'image.png', dataUrl } = req.body ?? {};
  if (!dataUrl || typeof dataUrl !== 'string') {
    return res.status(400).json({ error: 'dataUrl is required.' });
  }
  const match = dataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
  if (!match) {
    return res.status(400).json({ error: 'Invalid image data URL.' });
  }
  const mime = match[1];
  const extFromMime = mime.split('/')[1]?.replace('jpeg', 'jpg').replace('+xml', '') || 'png';
  const rawExt = path.extname(filename).replace('.', '');
  const ext = (rawExt || extFromMime).replace(/[^a-zA-Z0-9]/g, '') || 'png';
  const rawBase = path.basename(filename, path.extname(filename));
  const safeBase = rawBase.replace(/[^a-zA-Z0-9\u4e00-\u9fff_-]+/g, '-').replace(/^-|-$/g, '') || 'image';

  let outName = `${safeBase}.${ext}`;
  if (fs.existsSync(path.join(uploadsDir, outName))) {
    outName = `${safeBase}-${randomUUID().slice(0, 6)}.${ext}`;
  }
  const outPath = path.join(uploadsDir, outName);
  fs.writeFileSync(outPath, Buffer.from(match[2], 'base64'));
  res.json({ url: `/uploads/${outName}`, originalName: `${safeBase}.${ext}` });
});

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, dbPath });
});

// List all projects with word totals
app.get('/api/projects', (_req, res) => {
  const projects = db
    .prepare(
      `SELECT p.*,
        COALESCE((SELECT SUM(d.word_count) FROM documents d WHERE d.project_id = p.id), 0) AS total_words,
        COALESCE((SELECT COUNT(*) FROM documents d WHERE d.project_id = p.id), 0) AS document_count
      FROM projects p
      ORDER BY p.updated_at DESC`
    )
    .all();
  res.json(projects);
});

// Create a new project (with an initial starter document)
app.post('/api/projects', (req, res) => {
  const {
    title,
    type = 'novel',
    genre = '',
    synopsis = '',
    target_words,
    daily_goal,
  } = req.body ?? {};

  if (!title || !title.trim()) {
    return res.status(400).json({ error: 'Project title is required.' });
  }

  const now = new Date().toISOString();
  const id = randomUUID();
  const defaultTarget = type === 'novel' ? 50000 : 2000;
  const defaultDaily = type === 'novel' ? 1000 : 500;

  db.prepare(
    `INSERT INTO projects (id, title, type, genre, synopsis, target_words, daily_goal, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    id,
    title.trim(),
    type === 'article' ? 'article' : 'novel',
    genre.trim(),
    synopsis.trim(),
    Number(target_words) || defaultTarget,
    Number(daily_goal) || defaultDaily,
    now,
    now
  );

  // Create initial starter document
  if (type === 'article') {
    db.prepare(
      `INSERT INTO documents (id, project_id, parent_id, title, kind, content, synopsis, status, target_words, word_count, sort_order, created_at, updated_at)
       VALUES (?, ?, NULL, ?, 'section', '', '', 'draft', 500, 0, 0, ?, ?)`
    ).run(randomUUID(), id, '正文', now, now);
  } else {
    db.prepare(
      `INSERT INTO documents (id, project_id, parent_id, title, kind, content, synopsis, status, target_words, word_count, sort_order, created_at, updated_at)
       VALUES (?, ?, NULL, ?, 'scene', '', '', 'draft', 1000, 0, 0, ?, ?)`
    ).run(randomUUID(), id, '新片段', now, now);
  }

  const created = db.prepare('SELECT * FROM projects WHERE id = ?').get(id);
  res.status(201).json(created);
});

app.patch('/api/projects/:id', (req, res) => {
  const { id } = req.params;
  const existing = db.prepare('SELECT * FROM projects WHERE id = ?').get(id);
  if (!existing) return res.status(404).json({ error: 'Project not found.' });

  const { title, genre, synopsis, target_words, daily_goal, type } = req.body ?? {};
  const now = new Date().toISOString();

  db.prepare(
    `UPDATE projects
     SET title = ?, type = ?, genre = ?, synopsis = ?, target_words = ?, daily_goal = ?, updated_at = ?
     WHERE id = ?`
  ).run(
    title !== undefined ? String(title).trim() || existing.title : existing.title,
    type === 'article' || type === 'novel' ? type : existing.type,
    genre !== undefined ? String(genre) : existing.genre,
    synopsis !== undefined ? String(synopsis) : existing.synopsis,
    target_words !== undefined ? Number(target_words) || 0 : existing.target_words,
    daily_goal !== undefined ? Number(daily_goal) || 0 : existing.daily_goal,
    now,
    id
  );

  const updated = db.prepare('SELECT * FROM projects WHERE id = ?').get(id);
  res.json(updated);
});

app.delete('/api/projects/:id', (req, res) => {
  const { id } = req.params;
  const info = db.prepare('DELETE FROM projects WHERE id = ?').run(id);
  if (info.changes === 0) return res.status(404).json({ error: 'Project not found.' });
  res.json({ deleted: true });
});

// Full workspace payload for a project
app.get('/api/projects/:id/workspace', (req, res) => {
  const { id } = req.params;
  const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(id);
  if (!project) return res.status(404).json({ error: 'Project not found.' });

  const documents = db
    .prepare('SELECT * FROM documents WHERE project_id = ? ORDER BY sort_order ASC, created_at ASC')
    .all(id);

  const entities = db
    .prepare('SELECT * FROM story_entities WHERE project_id = ? ORDER BY category ASC, sort_order ASC, created_at ASC')
    .all(id);

  const todayStr = todayISO();
  const yestDate = new Date();
  yestDate.setDate(yestDate.getDate() - 1);
  const yesterdayStr = yestDate.toISOString().slice(0, 10);

  const session = db
    .prepare('SELECT words_written FROM writing_sessions WHERE project_id = ? AND date = ?')
    .get(id, todayStr);

  const yesterdaySession = db
    .prepare('SELECT words_written FROM writing_sessions WHERE project_id = ? AND date = ?')
    .get(id, yesterdayStr);

  const recentRows = db
    .prepare('SELECT date, words_written FROM writing_sessions WHERE project_id = ? ORDER BY date DESC LIMIT 14')
    .all(id);
  const sessionMap = new Map(recentRows.map((r) => [r.date, r.words_written]));
  const recentSessions = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const iso = d.toISOString().slice(0, 10);
    recentSessions.push({ date: iso, words: sessionMap.get(iso) ?? 0 });
  }

  res.json({
    project,
    documents,
    entities,
    todayWords: session ? session.words_written : 0,
    yesterdayWords: yesterdaySession ? yesterdaySession.words_written : 0,
    recentSessions,
  });
});

// Create document (chapter, scene, section, note)
app.post('/api/projects/:id/documents', (req, res) => {
  const { id: projectId } = req.params;
  const project = db.prepare('SELECT id FROM projects WHERE id = ?').get(projectId);
  if (!project) return res.status(404).json({ error: 'Project not found.' });

  const {
    parent_id = null,
    title = 'Untitled',
    kind = 'scene',
    content = '',
    synopsis = '',
    status = 'draft',
    target_words = 0,
  } = req.body ?? {};

  const maxOrderRow = db
    .prepare('SELECT COALESCE(MAX(sort_order), -1) AS max_order FROM documents WHERE project_id = ?')
    .get(projectId);

  const now = new Date().toISOString();
  const docId = randomUUID();
  const wordCount = countWords(content);

  db.prepare(
    `INSERT INTO documents (id, project_id, parent_id, title, kind, content, synopsis, status, target_words, word_count, sort_order, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    docId,
    projectId,
    parent_id,
    String(title).trim() || 'Untitled',
    kind,
    content,
    synopsis,
    status,
    Number(target_words) || 0,
    wordCount,
    (maxOrderRow?.max_order ?? -1) + 1,
    now,
    now
  );

  db.prepare('UPDATE projects SET updated_at = ? WHERE id = ?').run(now, projectId);
  const created = db.prepare('SELECT * FROM documents WHERE id = ?').get(docId);
  res.status(201).json(created);
});

// Update document + track daily writing progress
app.patch('/api/documents/:id', (req, res) => {
  const { id } = req.params;
  const existing = db.prepare('SELECT * FROM documents WHERE id = ?').get(id);
  if (!existing) return res.status(404).json({ error: 'Document not found.' });

  const { title, content, synopsis, status, target_words, sort_order, parent_id, kind } = req.body ?? {};
  const now = new Date().toISOString();

  const nextContent = content !== undefined ? String(content) : existing.content;
  const nextWordCount = content !== undefined ? countWords(nextContent) : existing.word_count;
  const wordDelta = nextWordCount - existing.word_count;

  db.prepare(
    `UPDATE documents
     SET title = ?, content = ?, synopsis = ?, status = ?, target_words = ?, word_count = ?, sort_order = ?, parent_id = ?, kind = ?, updated_at = ?
     WHERE id = ?`
  ).run(
    title !== undefined ? String(title).trim() || existing.title : existing.title,
    nextContent,
    synopsis !== undefined ? String(synopsis) : existing.synopsis,
    status !== undefined ? status : existing.status,
    target_words !== undefined ? Number(target_words) || 0 : existing.target_words,
    nextWordCount,
    sort_order !== undefined ? Number(sort_order) : existing.sort_order,
    parent_id !== undefined ? parent_id : existing.parent_id,
    kind !== undefined ? kind : existing.kind,
    now,
    id
  );

  db.prepare('UPDATE projects SET updated_at = ? WHERE id = ?').run(now, existing.project_id);

  if (wordDelta !== 0) {
    const today = todayISO();
    const session = db
      .prepare('SELECT id, words_written FROM writing_sessions WHERE project_id = ? AND date = ?')
      .get(existing.project_id, today);

    if (session) {
      const nextWords = Math.max(0, session.words_written + wordDelta);
      db.prepare('UPDATE writing_sessions SET words_written = ? WHERE id = ?').run(
        nextWords,
        session.id
      );
    } else if (wordDelta > 0) {
      db.prepare(
        'INSERT INTO writing_sessions (id, project_id, date, words_written) VALUES (?, ?, ?, ?)'
      ).run(randomUUID(), existing.project_id, today, wordDelta);
    }
  }

  const updated = db.prepare('SELECT * FROM documents WHERE id = ?').get(id);
  const todaySession = db
    .prepare('SELECT words_written FROM writing_sessions WHERE project_id = ? AND date = ?')
    .get(existing.project_id, todayISO());

  res.json({
    document: updated,
    todayWords: todaySession ? todaySession.words_written : 0,
  });
});

// Batch reorder documents
app.post('/api/projects/:id/documents/reorder', (req, res) => {
  const { items } = req.body ?? {};
  if (!Array.isArray(items)) return res.status(400).json({ error: 'items array required.' });

  const stmt = db.prepare('UPDATE documents SET sort_order = ?, parent_id = ? WHERE id = ? AND project_id = ?');
  db.exec('BEGIN');
  try {
    for (const item of items) {
      stmt.run(Number(item.sort_order) || 0, item.parent_id ?? null, item.id, req.params.id);
    }
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }

  const documents = db
    .prepare('SELECT * FROM documents WHERE project_id = ? ORDER BY sort_order ASC, created_at ASC')
    .all(req.params.id);
  res.json(documents);
});

app.delete('/api/documents/:id', (req, res) => {
  const { id } = req.params;
  const existing = db.prepare('SELECT project_id FROM documents WHERE id = ?').get(id);
  if (!existing) return res.status(404).json({ error: 'Document not found.' });

  db.prepare('DELETE FROM documents WHERE id = ?').run(id);
  db.prepare('UPDATE projects SET updated_at = ? WHERE id = ?').run(
    new Date().toISOString(),
    existing.project_id
  );
  res.json({ deleted: true });
});

// Story Bible / Research entities
app.post('/api/projects/:id/entities', (req, res) => {
  const { id: projectId } = req.params;
  const project = db.prepare('SELECT id FROM projects WHERE id = ?').get(projectId);
  if (!project) return res.status(404).json({ error: 'Project not found.' });

  const { category = 'character', name = 'Untitled', summary = '', details = {}, tags = '' } = req.body ?? {};
  const now = new Date().toISOString();
  const entityId = randomUUID();
  const maxOrderRow = db
    .prepare('SELECT COALESCE(MAX(sort_order), -1) AS max_order FROM story_entities WHERE project_id = ? AND category = ?')
    .get(projectId, category);

  db.prepare(
    `INSERT INTO story_entities (id, project_id, category, name, summary, details_json, tags, sort_order, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    entityId,
    projectId,
    category,
    String(name).trim() || 'Untitled',
    summary,
    JSON.stringify(details),
    tags,
    (maxOrderRow?.max_order ?? -1) + 1,
    now,
    now
  );

  const created = db.prepare('SELECT * FROM story_entities WHERE id = ?').get(entityId);
  res.status(201).json(created);
});

app.post('/api/projects/:id/entities/reorder', (req, res) => {
  const { items } = req.body ?? {};
  if (!Array.isArray(items)) return res.status(400).json({ error: 'items array required.' });

  const stmt = db.prepare('UPDATE story_entities SET sort_order = ? WHERE id = ? AND project_id = ?');
  db.exec('BEGIN');
  try {
    for (const item of items) {
      stmt.run(Number(item.sort_order) || 0, item.id, req.params.id);
    }
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }

  const entities = db
    .prepare('SELECT * FROM story_entities WHERE project_id = ? ORDER BY category ASC, sort_order ASC, created_at ASC')
    .all(req.params.id);
  res.json(entities);
});

app.patch('/api/entities/:id', (req, res) => {
  const { id } = req.params;
  const existing = db.prepare('SELECT * FROM story_entities WHERE id = ?').get(id);
  if (!existing) return res.status(404).json({ error: 'Entity not found.' });

  const { category, name, summary, details, tags } = req.body ?? {};
  const now = new Date().toISOString();

  db.prepare(
    `UPDATE story_entities
     SET category = ?, name = ?, summary = ?, details_json = ?, tags = ?, updated_at = ?
     WHERE id = ?`
  ).run(
    category !== undefined ? category : existing.category,
    name !== undefined ? String(name).trim() || existing.name : existing.name,
    summary !== undefined ? String(summary) : existing.summary,
    details !== undefined ? JSON.stringify(details) : existing.details_json,
    tags !== undefined ? String(tags) : existing.tags,
    now,
    id
  );

  const updated = db.prepare('SELECT * FROM story_entities WHERE id = ?').get(id);
  res.json(updated);
});

app.delete('/api/entities/:id', (req, res) => {
  const info = db.prepare('DELETE FROM story_entities WHERE id = ?').run(req.params.id);
  if (info.changes === 0) return res.status(404).json({ error: 'Entity not found.' });
  res.json({ deleted: true });
});

// Strip embedded manuscript notes like [[note: ...]], [[注: ...]], or <!-- ... -->
function stripEmbeddedNotes(text) {
  if (!text) return '';
  return text
    .replace(/\[\[(?:note|注)\s*[:：][\s\S]*?\]\]/gi, '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

// Export project as Markdown (clean or with notes) or JSON
app.get('/api/projects/:id/export', (req, res) => {
  const { id } = req.params;
  const format = req.query.format === 'json' ? 'json' : 'markdown';
  const includeNotes = req.query.includeNotes === 'true';
  const docIdsParam = typeof req.query.docIds === 'string' ? req.query.docIds.trim() : '';
  const selectedIds = docIdsParam
    ? new Set(docIdsParam.split(',').map((s) => s.trim()).filter(Boolean))
    : null;

  const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(id);
  if (!project) return res.status(404).json({ error: 'Project not found.' });

  const documents = db
    .prepare('SELECT * FROM documents WHERE project_id = ? ORDER BY sort_order ASC, created_at ASC')
    .all(id);
  const entities = db
    .prepare('SELECT * FROM story_entities WHERE project_id = ? ORDER BY category ASC, sort_order ASC, created_at ASC')
    .all(id);

  const safeSlug = project.title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || 'manuscript';

  if (format === 'json') {
    res.setHeader('Content-Disposition', `attachment; filename="${safeSlug}.json"`);
    return res.json({ exportedAt: new Date().toISOString(), project, documents, entities });
  }

  const lines = [`# ${project.title}`, ''];
  if (project.genre) lines.push(`*${project.genre}*`, '');
  if (project.synopsis) lines.push(`> ${project.synopsis}`, '');

  for (const doc of documents) {
    if (selectedIds) {
      if (!selectedIds.has(doc.id)) continue;
    } else if (doc.kind === 'note' && !includeNotes) {
      continue;
    }
    const heading =
      doc.kind === 'chapter' || doc.kind === 'section'
        ? `## ${doc.title}`
        : doc.kind === 'note'
        ? `### [Note] ${doc.title}`
        : `### ${doc.title}`;
    lines.push(heading, '');
    const rawContent = doc.content ? doc.content.trim() : '';
    const finalContent = includeNotes ? rawContent : stripEmbeddedNotes(rawContent);
    if (finalContent) {
      lines.push(finalContent, '');
    }
  }

  const selectedSuffix = selectedIds ? '-selected' : '';
  const suffix = includeNotes ? '-with-notes' : '';
  res.setHeader('Content-Type', 'text/markdown; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="${safeSlug}${selectedSuffix}${suffix}.md"`);
  res.send(lines.join('\n'));
});

const distDir = path.resolve(__dirname, '..', 'dist');
if (process.env.SERVE_STATIC === 'true' && fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get(/^(?!\/api(?:\/|$)|\/uploads(?:\/|$)).*/, (_req, res) => {
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Inkwell Studio listening on http://0.0.0.0:${PORT} (DB: ${dbPath})`);
});
