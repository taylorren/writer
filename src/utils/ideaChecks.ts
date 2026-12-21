import type { DocumentItem, StoryEntity } from '../types';

export interface EntityAppearance {
  docId: string;
  docTitle: string;
  status?: '已写透' | '铺垫' | '提及';
  note?: string;
}

export interface EntityCheckResult {
  mentionCount: number;
  appearances: EntityAppearance[];
  isUnused: boolean;
  needsDetails: boolean;
  needsAttention: boolean;
  isWikiCompiled: boolean;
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

  return Array.from(candidates);
}

function getCompiledAppearances(entity: StoryEntity): EntityAppearance[] | null {
  try {
    const parsed = JSON.parse(entity.details_json || '{}');
    if (Array.isArray(parsed?.appearances)) {
      return parsed.appearances.filter(
        (item: unknown): item is EntityAppearance =>
          typeof item === 'object' &&
          item !== null &&
          typeof (item as EntityAppearance).docId === 'string' &&
          typeof (item as EntityAppearance).docTitle === 'string'
      );
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Checks whether a Story Bible entry / idea appears in any manuscript document.
 * Prefers LLM-compiled `details_json.appearances` (via `/writer-wiki-sync`) when present;
 * falls back to name/alias/image matching otherwise.
 */
export function checkEntityUsage(entity: StoryEntity, documents: DocumentItem[]): EntityCheckResult {
  const manuscriptDocs = documents.filter((d) => d.kind !== 'note');
  const compiled = getCompiledAppearances(entity);

  if (compiled !== null) {
    const validDocIds = new Set(manuscriptDocs.map((d) => d.id));
    const filtered = compiled.filter((a) => validDocIds.has(a.docId));
    const uniqueDocs = new Set(filtered.map((a) => a.docId));
    const mentionCount = uniqueDocs.size;
    const isUnused = mentionCount === 0;
    const needsDetails = !entity.summary.trim();
    return {
      mentionCount,
      appearances: filtered,
      isUnused,
      needsDetails,
      needsAttention: isUnused || needsDetails,
      isWikiCompiled: true,
    };
  }

  const keywords = extractEntityKeywords(entity).map((k) => k.toLowerCase());
  const meta = getEntityImageMeta(entity);
  const imageUrl = meta.imageUrl.toLowerCase();
  const imageName = meta.imageName.toLowerCase();
  const imageFilename = imageUrl ? imageUrl.split('/').pop() || '' : '';

  const matchedAppearances: EntityAppearance[] = [];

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
      matchedAppearances.push({ docId: doc.id, docTitle: doc.title });
    }
  }

  const mentionCount = matchedAppearances.length;
  const isUnused = mentionCount === 0;
  const needsDetails = !entity.summary.trim();
  const needsAttention = isUnused || needsDetails;

  return {
    mentionCount,
    appearances: matchedAppearances,
    isUnused,
    needsDetails,
    needsAttention,
    isWikiCompiled: false,
  };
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
