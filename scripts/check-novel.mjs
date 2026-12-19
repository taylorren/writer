#!/usr/bin/env node
/**
 * Standalone coverage & consistency checker for Inkwell Studio.
 * Cross-checks all Story Bible entries (characters, locations, items, lore, threads)
 * against both SQLite documents and external .docx/.md manuscripts.
 *
 * Usage:
 *   pnpm check:novel
 *   node scripts/check-novel.mjs --include-02   (also scan 02.docx)
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { DatabaseSync } from 'node:sqlite';

const include02 = process.argv.includes('--include-02');
const dirFlagIdx = process.argv.indexOf('--dir');
const dbPath = path.resolve(process.cwd(), 'data', 'inkwell.db');
const docxDir =
  (dirFlagIdx !== -1 && process.argv[dirFlagIdx + 1]) || process.env.MANUSCRIPT_DIR || '';

if (!fs.existsSync(dbPath)) {
  console.error('Database not found:', dbPath);
  process.exit(1);
}

const db = new DatabaseSync(dbPath);
const project = db.prepare('SELECT * FROM projects ORDER BY updated_at DESC LIMIT 1').get();
if (!project) {
  console.error('No project found in database.');
  process.exit(1);
}

const entities = db
  .prepare('SELECT * FROM story_entities WHERE project_id = ? ORDER BY category ASC, sort_order ASC, created_at ASC')
  .all(project.id);

const dbDocs = db
  .prepare("SELECT id, title, kind, content, synopsis FROM documents WHERE project_id = ? AND kind != 'note'")
  .all(project.id);

const sources = [];

// 1. Add non-empty SQLite documents
for (const d of dbDocs) {
  const text = `${d.title}\n${d.synopsis}\n${d.content}`.trim();
  if (d.content?.trim() || d.synopsis?.trim()) {
    sources.push({ name: `[工坊] ${d.title}`, text });
  }
}

// 2. Add external .docx files if MANUSCRIPT_DIR or --dir is provided
if (docxDir && fs.existsSync(docxDir)) {
  const pyScript = `
import sys, zipfile, xml.etree.ElementTree as ET
ns = {'w': 'http://schemas.openxmlformats.org/wordprocessingml/2006/main'}
with zipfile.ZipFile(sys.argv[1]) as z:
    root = ET.fromstring(z.read('word/document.xml'))
    paras = [''.join(t.text for t in p.findall('.//w:t', ns) if t.text) for p in root.findall('.//w:p', ns)]
    print('\\n'.join(p for p in paras if p))
`;
  const files = fs
    .readdirSync(docxDir)
    .filter((f) => f.endsWith('.docx'))
    .sort();
  for (const f of files) {
    if (!include02 && f === '02.docx') continue;
    const full = path.join(docxDir, f);
    const text = execFileSync('python3', ['-c', pyScript, full], { encoding: 'utf8', maxBuffer: 20 * 1024 * 1024 });
    sources.push({ name: `[文稿] ${f}`, text });
  }
}

function countCJKAndWords(text) {
  const cjk = (text.match(/[\u4e00-\u9fff]/g) || []).length;
  const latin = text.replace(/[\u4e00-\u9fff]/g, ' ').trim().split(/\s+/).filter(Boolean).length;
  return cjk + latin;
}

function extractKeywords(entity) {
  // Strip prefixes like 【AI构想】 or 【Outline.xlsx】 and split on （）、｜
  let clean = entity.name.replace(/^【[^】]+】\s*/g, '').trim();
  const candidates = new Set();

  if (clean.includes('｜')) {
    const parts = clean.split('｜').map((p) => p.trim());
    for (const p of parts.slice(1)) {
      const base = p.replace(/[（(][^）)]*[）)]/g, '').trim();
      if (base.length >= 2) candidates.add(base);
    }
  } else {
    const base = clean.replace(/[（(][^）)]*[）)]/g, '').trim();
    if (base.length >= 2) candidates.add(base);
  }

  // Also extract parenthesized aliases like 老凯（凯爷） -> 凯爷, 丁风（火哥） -> 火哥
  const parens = clean.match(/[（(]([^）)]+)[）)]/g) || [];
  for (const pr of parens) {
    const inner = pr.slice(1, -1).trim();
    if (inner.length >= 2 && !inner.includes('张') && !inner.includes('排') && !inner.includes('列')) {
      candidates.add(inner);
    }
  }

  // Also include specific tags as alias keywords (ignoring generic organizational tags)
  const IGNORE_TAGS = new Set(['ai构想', 'outline.xlsx', '第一部', '第二部', '第三部', '灵感', '塔罗牌', '双向交错', '制度', '主线', '身份', '命案', '犯人', '狱方', '主角']);
  if (entity.tags) {
    for (const rawTag of entity.tags.split(/[,，]/)) {
      const t = rawTag.trim();
      if (t.length >= 2 && !IGNORE_TAGS.has(t.toLowerCase())) {
        candidates.add(t);
      }
    }
  }

  // Image filename if present
  try {
    const det = JSON.parse(entity.details_json || '{}');
    if (det.imageName) candidates.add(det.imageName);
  } catch {}

  return Array.from(candidates);
}

function countMatches(text, keywords) {
  let total = 0;
  const lower = text.toLowerCase();
  for (const kw of keywords) {
    const k = kw.toLowerCase();
    let pos = 0;
    while ((pos = lower.indexOf(k, pos)) !== -1) {
      total++;
      pos += k.length;
    }
  }
  return total;
}

const CAT_NAMES = {
  character: '人物角色',
  location: '地点场景',
  item: '道具物品',
  lore: '世界观设定',
  thread: '剧情线索',
  research: '资料来源',
};

console.log(`\n========================================`);
console.log(`《${project.title}》写作覆盖率核查报告`);
console.log(`========================================`);
console.log(`已扫描文稿 (${sources.length} 份):`);
let totalWords = 0;
for (const s of sources) {
  const w = countCJKAndWords(s.text);
  totalWords += w;
  console.log(`  - ${s.name}: ${w.toLocaleString()} 字`);
}
console.log(`合计正文体量: ${totalWords.toLocaleString()} 字\n`);

const missing = [];
for (const cat of ['character', 'location', 'item', 'lore', 'thread']) {
  const group = entities.filter((e) => e.category === cat);
  if (group.length === 0) continue;

  console.log(`--- ${CAT_NAMES[cat]} (${group.length} 条) ---`);
  for (const e of group) {
    const kws = extractKeywords(e);
    const hits = [];
    let sum = 0;
    for (const s of sources) {
      const c = countMatches(s.text, kws);
      if (c > 0) {
        hits.push(`${s.name.replace(/^\[[^\]]+\]\s*/, '')}(${c})`);
        sum += c;
      }
    }
    if (sum === 0) {
      console.log(`  [未写入] ${e.name}  (关键词: ${kws.join(', ') || '无'})`);
      missing.push({ cat: CAT_NAMES[cat], name: e.name });
    } else {
      console.log(`  [已写 ${String(sum).padStart(4)} 次] ${e.name}  -> ${hits.join(', ')}`);
    }
  }
  console.log('');
}

// Embedded notes check
const notePattern = /\[\[(?:note|注)\s*[:：]\s*([\s\S]*?)\]\]|<!--([\s\S]*?)-->/gi;
const embeddedNotes = [];
for (const s of sources) {
  notePattern.lastIndex = 0;
  let m;
  while ((m = notePattern.exec(s.text)) !== null) {
    const txt = (m[1] ?? m[2] ?? '').trim();
    if (txt) embeddedNotes.push({ source: s.name, txt });
  }
}

console.log(`--- 文中批注 ([[note: ...]]) ---`);
if (embeddedNotes.length === 0) {
  console.log('  暂无未处理的文中批注。');
} else {
  for (const n of embeddedNotes) {
    console.log(`  - ${n.source}: ${n.txt}`);
  }
}

console.log(`\n汇总: 共 ${entities.length} 条设定，已写入 ${entities.length - missing.length} 条，尚未写入正文 ${missing.length} 条。`);

// Daily progress tracking snapshot (data/progress_log.json)
const logPath = path.resolve(process.cwd(), 'data', 'progress_log.json');
let log = {};
if (fs.existsSync(logPath)) {
  try {
    log = JSON.parse(fs.readFileSync(logPath, 'utf8'));
  } catch {}
}

const nowDate = new Date();
const localToday = new Date(nowDate.getTime() - nowDate.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
const yest = new Date(nowDate.getTime() - nowDate.getTimezoneOffset() * 60000 - 86400000).toISOString().slice(0, 10);

if (!log[localToday]) {
  // First check of today: baseline starts from previous recorded total if any
  const prevDates = Object.keys(log).filter((d) => d < localToday).sort();
  const prevTotal = prevDates.length > 0 ? log[prevDates[prevDates.length - 1]].totalWords : totalWords;
  log[localToday] = {
    totalWords,
    written: Math.max(0, totalWords - prevTotal),
  };
} else {
  const prevDates = Object.keys(log).filter((d) => d < localToday).sort();
  const prevTotal = prevDates.length > 0 ? log[prevDates[prevDates.length - 1]].totalWords : log[localToday].totalWords;
  log[localToday] = {
    totalWords,
    written: Math.max(0, totalWords - prevTotal),
  };
}

fs.writeFileSync(logPath, JSON.stringify(log, null, 2));

const yestWritten = log[yest] ? log[yest].written : 0;
console.log(`\n--- 每日写作进度跟踪 ---`);
console.log(`  昨日 (${yest}): ${yestWritten.toLocaleString()} 字`);
console.log(`  今日 (${localToday}): ${log[localToday].written.toLocaleString()} 字（当前总计 ${totalWords.toLocaleString()} 字）`);
console.log(`  近 7 天记录:`);
for (let i = 6; i >= 0; i--) {
  const d = new Date(nowDate.getTime() - nowDate.getTimezoneOffset() * 60000 - i * 86400000).toISOString().slice(0, 10);
  const w = log[d] ? log[d].written : 0;
  console.log(`    ${d}: ${w.toLocaleString()} 字`);
}
console.log('');
