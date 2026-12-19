import type { DocumentItem, StoryEntity } from '../types';

export interface EntityCheckResult {
  mentionCount: number;
  isUnused: boolean;
  needsDetails: boolean;
  needsAttention: boolean;
}

export interface EmbeddedNoteItem {
  docId: string;
  docTitle: string;
  noteText: string;
  paraNum: number;
  start: number;
  end: number;
}

function getEntityImageMeta(entity: StoryEntity): { imageUrl: string; imageName: string } {
  try {
    const parsed = JSON.parse(entity.details_json || '{}');
    return {
      imageUrl: typeof parsed?.image === 'string' ? parsed.image.trim() : '',
      imageName: typeof parsed?.imageName === 'string' ? parsed.imageName.trim() : '',
    };
  } catch {
    return { imageUrl: '', imageName: '' };
  }
}

const IGNORE_TAGS = new Set([
  'ai构想',
  'outline.xlsx',
  '第一部',
  '第二部',
  '第三部',
  '灵感',
  '塔罗牌',
  '双向交错',
  '制度',
  '主线',
  '身份',
  '命案',
  '犯人',
  '狱方',
  '主角',
]);

function extractEntityKeywords(entity: StoryEntity): string[] {
  const clean = entity.name.replace(/^【[^】]+】\s*/g, '').trim();
  const candidates = new Set<string>();

  if (clean.includes('｜')) {
    const parts = clean.split('｜').map((p) => p.trim());
    for (const p of parts.slice(1)) {
      const base = p.replace(/[（(][^）)]*[）)]/g, '').trim();
      if (base.length >= 2 || /[\u4e00-\u9fff]/.test(base)) candidates.add(base);
    }
  } else {
    const base = clean.replace(/[（(][^）)]*[）)]/g, '').trim();
    if (base.length >= 2 || /[\u4e00-\u9fff]/.test(base)) candidates.add(base);
  }

  const parens = clean.match(/[（(]([^）)]+)[）)]/g) || [];
  for (const pr of parens) {
    const inner = pr.slice(1, -1).trim();
    if (inner.length >= 2 && !inner.includes('张') && !inner.includes('排') && !inner.includes('列')) {
      candidates.add(inner);
    }
  }

  if (entity.tags) {
    for (const rawTag of entity.tags.split(/[,，]/)) {
      const t = rawTag.trim();
      if (t.length >= 2 && !IGNORE_TAGS.has(t.toLowerCase())) {
        candidates.add(t);
      }
    }
  }

  return Array.from(candidates);
}

/**
 * Checks whether a Story Bible entry / idea appears in any manuscript document
 * (by entry name/aliases/tags in title/synopsis/content, or by Markdown image reference `![...](...)`).
 */
export function checkEntityUsage(entity: StoryEntity, documents: DocumentItem[]): EntityCheckResult {
  const keywords = extractEntityKeywords(entity).map((k) => k.toLowerCase());
  const meta = getEntityImageMeta(entity);
  const imageUrl = meta.imageUrl.toLowerCase();
  const imageName = meta.imageName.toLowerCase();
  const imageFilename = imageUrl ? imageUrl.split('/').pop() || '' : '';
  const manuscriptDocs = documents.filter((d) => d.kind !== 'note');

  let mentionCount = 0;

  for (const doc of manuscriptDocs) {
    const haystack = `${doc.title}\n${doc.synopsis}\n${doc.content}`.toLowerCase();
    const matchedByName = keywords.some((kw) => haystack.includes(kw));

    let matchedByImage = false;
    if (!matchedByName && (imageUrl || imageName)) {
      // Match full URL (/uploads/layout.jpg), saved filename, or original filename (layout.jpg) inside ![...](...)
      const mdImageMatches = doc.content.match(/!\[[^\]]*\]\(([^)]+)\)/g) || [];
      matchedByImage = mdImageMatches.some((mdImg) => {
        const lower = mdImg.toLowerCase();
        return (
          (imageUrl && lower.includes(imageUrl)) ||
          (imageFilename && lower.includes(imageFilename)) ||
          (imageName && lower.includes(imageName))
        );
      });
    }

    if (matchedByName || matchedByImage) {
      mentionCount += 1;
    }
  }

  const isUnused = mentionCount === 0;
  const needsDetails = !entity.summary.trim();
  const needsAttention = isUnused || needsDetails;

  return { mentionCount, isUnused, needsDetails, needsAttention };
}

/**
 * Extracts embedded notes like [[note: ...]], [[注: ...]], or <!-- ... --> from manuscript documents.
 */
export function extractEmbeddedNotes(documents: DocumentItem[]): EmbeddedNoteItem[] {
  const results: EmbeddedNoteItem[] = [];
  const pattern = /\[\[(?:note|注)\s*[:：]\s*([\s\S]*?)\]\]|<!--([\s\S]*?)-->/gi;

  for (const doc of documents) {
    if (doc.kind === 'note' || !doc.content) continue;
    pattern.lastIndex = 0;
    let match: RegExpExecArray | null;
    while ((match = pattern.exec(doc.content)) !== null) {
      const noteText = (match[1] ?? match[2] ?? '').trim();
      if (noteText) {
        const prefix = doc.content.slice(0, match.index);
        const paraNum = prefix
          .split('\n')
          .filter((l) => l.trim().length > 0).length + 1;
        results.push({
          docId: doc.id,
          docTitle: doc.title,
          noteText,
          paraNum,
          start: match.index,
          end: match.index + match[0].length,
        });
      }
    }
  }

  return results;
}
