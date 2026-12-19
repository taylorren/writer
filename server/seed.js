import { randomUUID } from 'node:crypto';
import { db, countWords, todayISO } from './db.js';

export function seedIfEmpty() {
  const row = db.prepare('SELECT COUNT(*) as count FROM projects').get();
  if (row && row.count > 0) return;

  const now = new Date().toISOString();
  const novelId = randomUUID();
  const articleId = randomUUID();

  const insertProject = db.prepare(`
    INSERT INTO projects (id, title, type, genre, synopsis, target_words, daily_goal, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  insertProject.run(
    novelId,
    'The Glass Cartographer',
    'novel',
    'Literary Speculative Fiction',
    'In a coastal city where memories are blown into fragile glass spheres, an apprentice mapmaker discovers an uncharted district that exists only at low tide.',
    65000,
    1200,
    now,
    now
  );

  insertProject.run(
    articleId,
    'The Architecture of Quiet Focus',
    'article',
    'Essay / Technology & Craft',
    'An exploration of how physical and digital environments shape deep creative work, and why frictionless tools often undermine deliberate thought.',
    2500,
    600,
    now,
    now
  );

  const insertDoc = db.prepare(`
    INSERT INTO documents (id, project_id, parent_id, title, kind, content, synopsis, status, target_words, word_count, sort_order, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const ch1Id = randomUUID();
  const ch2Id = randomUUID();

  const scene1Text = `The kiln at the end of Lantern Pier never truly went cold. Even in the blue hour before dawn, when salt mist curled over the cobbles and the harbor bells hung silent, a faint amber pulse breathed behind the iron shutter.

Mara balanced her brass calipers on the workbench and held the newest sphere up to the skylight. Inside the clear curve of glass, a street she had never walked was already cooling into silvered lines—three narrow steps, a crooked awning, and the shadow of a lantern swaying in wind that had long since died.

"You're drawing from the wet sand again," Master Vey said without looking up from his ledger. His voice carried the dry rasp of pumice. "The Guild pays for streets that stay put when the tide comes in."

"It was there yesterday," Mara said. "Right past the customs house."

Vey finally raised his spectacles. "Lots of things are there yesterday. That doesn't make them geography."`;

  const scene2Text = `By noon the market square had filled with the clink of courier satchels and the smell of roasted chestnuts. Mara kept her coat collar turned up as she threaded between the stalls, her satchel heavy with blank vellum and two vials of cobalt ink.

At the edge of the seawall, the water had dropped lower than the almanac promised. Dark pilings jutted from the silt like ribs, and between them lay a flagstone causeway she could have sworn had been submerged since the autumn storms.

She knelt, pressed two fingers against the cold stone, and felt a faint vibration—not the harbor swell, but the steady hum of a bell rope pulled somewhere beneath the quay.`;

  const scene3Text = `The archive beneath the Guildhall smelled of cedar shavings and old rain. Shelves of blown-glass globes rose three stories high, each labeled with a copper tag and a year.

Mara set her lantern on the oak table and turned the index wheel until the Brass Quarter rotated into view. Three slots were empty. Someone had checked out the tide-charts for 1894—and left no receipt in the ledger.`;

  insertDoc.run(
    ch1Id,
    novelId,
    null,
    'Chapter 1: Low Tide at Lantern Pier',
    'chapter',
    '',
    'Mara discovers an unmapped street inside a fresh memory-glass sphere and argues with Master Vey about charting tidal districts.',
    'revising',
    2500,
    0,
    0,
    now,
    now
  );

  insertDoc.run(
    randomUUID(),
    novelId,
    ch1Id,
    'Scene 1: The Kiln Before Dawn',
    'scene',
    scene1Text,
    'Establish Mara’s workshop, the craft of glass cartography, and the tension with Master Vey.',
    'final',
    800,
    countWords(scene1Text),
    1,
    now,
    now
  );

  insertDoc.run(
    randomUUID(),
    novelId,
    ch1Id,
    'Scene 2: The Exposed Causeway',
    'scene',
    scene2Text,
    'Mara follows the receding tide past the customs house and finds the flagstone causeway.',
    'draft',
    1000,
    countWords(scene2Text),
    2,
    now,
    now
  );

  insertDoc.run(
    ch2Id,
    novelId,
    null,
    'Chapter 2: The Missing Globes',
    'chapter',
    '',
    'Mara descends into the Guildhall archive and discovers three missing tide-charts from 1894.',
    'draft',
    2200,
    0,
    3,
    now,
    now
  );

  insertDoc.run(
    randomUUID(),
    novelId,
    ch2Id,
    'Scene 1: Cedar & Old Rain',
    'scene',
    scene3Text,
    'Inside the Guildhall archive, Mara uncovers a gap in the 1894 Brass Quarter index.',
    'draft',
    1200,
    countWords(scene3Text),
    4,
    now,
    now
  );

  // Article sections
  const sec1 = `Every craftsperson knows the difference between a room that invites lingering and a room that demands attention. A carpenter’s bench, scarred by decades of chisels, carries a quiet authority: its tools sit within arm’s reach, each shaped for a single, honest task.

Digital writing tools rarely offer that same calm. Too often they arrive dressed like cockpits—notifications blinking in the periphery, formatting ribbons crowding the horizon, and metrics nagging at every pause.`;

  const sec2 = `When we strip away the noise, three elements remain essential for long-form writing:

1. **Spatial memory**: Knowing where your chapters, notes, and research live without hunting through nested folders.
2. **Low-friction capture**: A clean page that opens in milliseconds and saves every keystroke locally.
3. **Structured distance**: The ability to zoom out to an outline or character sheet when you lose the thread, then drop right back into the sentence.`;

  const sec3 = `The goal of a writing studio isn't to write for you—it is to hold the scaffolding steady while you do the slow, human work of finding the right word.`;

  insertDoc.run(
    randomUUID(),
    articleId,
    null,
    '1. The Carpenter’s Bench',
    'section',
    sec1,
    'Opening hook contrasting physical craft spaces with noisy modern software.',
    'final',
    500,
    countWords(sec1),
    0,
    now,
    now
  );

  insertDoc.run(
    randomUUID(),
    articleId,
    null,
    '2. Three Pillars of a Calm Studio',
    'section',
    sec2,
    'Break down spatial memory, low-friction capture, and structured distance.',
    'revising',
    900,
    countWords(sec2),
    1,
    now,
    now
  );

  insertDoc.run(
    randomUUID(),
    articleId,
    null,
    '3. Holding the Scaffolding Steady',
    'section',
    sec3,
    'Closing thesis on tools serving deliberate thought.',
    'draft',
    400,
    countWords(sec3),
    2,
    now,
    now
  );

  // Story Bible entities
  const insertEntity = db.prepare(`
    INSERT INTO story_entities (id, project_id, category, name, summary, details_json, tags, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  insertEntity.run(
    randomUUID(),
    novelId,
    'character',
    'Mara Vance',
    'Apprentice glass cartographer with an instinct for tidal anomalies.',
    JSON.stringify({
      role: 'Protagonist',
      age: '23',
      motivation: 'Uncover what happened to the sunken Brass Quarter—and her missing brother.',
      flaw: 'Obsessive; trusts her own perception over Guild protocol.',
      appearance: 'Ink-stained fingers, copper-rimmed spectacles, salt-stiffened wool coat.',
    }),
    'protagonist, guild, apprentice',
    now,
    now
  );

  insertEntity.run(
    randomUUID(),
    novelId,
    'character',
    'Master Vey',
    'Senior Guild cartographer who values permanence over curiosity.',
    JSON.stringify({
      role: 'Mentor / Gatekeeper',
      age: '61',
      motivation: 'Preserve the Guild’s monopoly on official harbor charts.',
      flaw: 'Refuses to acknowledge anything that cannot be anchored.',
      appearance: 'Stooped shoulders, leather apron dusted with pumice, silver beard.',
    }),
    'guild, mentor',
    now,
    now
  );

  insertEntity.run(
    randomUUID(),
    novelId,
    'location',
    'Lantern Pier',
    'The easternmost wharf where glass-kilns run day and night.',
    JSON.stringify({
      atmosphere: 'Smell of sea-salt, coal smoke, and hot silica.',
      significance: 'Home to Master Vey’s workshop and the lowest tidal steps in the city.',
    }),
    'harbor, workshop',
    now,
    now
  );

  insertEntity.run(
    randomUUID(),
    novelId,
    'lore',
    'Memory-Glass Cartography',
    'The Guild technique of capturing spatial impressions inside blown-glass spheres.',
    JSON.stringify({
      rules: 'Glass must be annealed within three hours of observation or the street lines blur.',
      limitation: 'Cannot reliably hold spaces submerged by saltwater.',
    }),
    'magic-system, craft',
    now,
    now
  );

  insertEntity.run(
    randomUUID(),
    novelId,
    'thread',
    'The 1894 Tide-Chart Disappearance',
    'Three globes from the Brass Quarter are missing from the Guildhall vault.',
    JSON.stringify({
      status: 'Active mystery',
      clues: 'No checkout receipt; dust undisturbed except around the 1894 rack.',
    }),
    'mystery, act-1',
    now,
    now
  );

  // Article research notes
  insertEntity.run(
    randomUUID(),
    articleId,
    'research',
    'Cal Newport — Deep Work (2016)',
    'Attention residue and the cost of context switching during creative sessions.',
    JSON.stringify({
      source: 'Book, Ch. 2',
      keyQuote: 'Clarity about what matters provides clarity about what does not.',
    }),
    'focus, attention',
    now,
    now
  );

  insertEntity.run(
    randomUUID(),
    articleId,
    'thread',
    'Core Thesis',
    'Great writing tools reduce cognitive overhead without automating away the author’s voice.',
    JSON.stringify({
      audience: 'Writers, designers, independent researchers',
    }),
    'thesis',
    now,
    now
  );

  // Seed today's writing session for visual progress
  const totalNovelWords = countWords(scene1Text) + countWords(scene2Text) + countWords(scene3Text);
  const totalArticleWords = countWords(sec1) + countWords(sec2) + countWords(sec3);

  db.prepare(
    'INSERT INTO writing_sessions (id, project_id, date, words_written) VALUES (?, ?, ?, ?)'
  ).run(randomUUID(), novelId, todayISO(), Math.min(totalNovelWords, 480));

  db.prepare(
    'INSERT INTO writing_sessions (id, project_id, date, words_written) VALUES (?, ?, ?, ?)'
  ).run(randomUUID(), articleId, todayISO(), Math.min(totalArticleWords, 310));
}
