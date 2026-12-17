// The public Excerpt model contains the editor-approved text and attribution.
const fields = [
  'id', 'text', 'title', 'body', 'themes', 'participantCategory', 'country', 'ageRange',
  'creditName', 'creditLine', 'language', 'contributedOn', 'exactDate', 'publishedAt',
  'synthetic', 'featured', 'parentId',
];

export async function loadPublishedArchive(client) {
  const records = new Map();
  const tokens = new Set();
  let nextToken;
  do {
    const page = await client.models.Excerpt.list({ authMode: 'identityPool', selectionSet: fields, limit: 100, nextToken });
    if (page.errors?.length || !Array.isArray(page.data)) throw new Error('Could not load published excerpts');
    for (const row of page.data) if (row?.id) records.set(row.id, row);
    nextToken = page.nextToken;
    if (nextToken && tokens.has(nextToken)) throw new Error('Repeated archive page');
    tokens.add(nextToken);
  } while (nextToken);

  const stories = new Map();
  const reflections = [];
  for (const row of records.values()) {
    if (row.synthetic || !row.text?.trim()) continue;
    const themes = [...new Set((row.themes || []).filter(theme => typeof theme === 'string' && theme.trim()))];
    const story = {
      id: row.id,
      title: row.title || '',
      text: row.text,
      body: row.body?.trim() ? row.body.trim().split(/\r?\n\s*\r?\n/) : null,
      theme: themes[0] || 'Uncategorized',
      themes,
      role: row.participantCategory || '',
      age: row.ageRange || '',
      country: row.country || '',
      language: row.language || '',
      credit: row.creditName ? [row.creditName, row.creditLine].filter(Boolean).join(' · ') : '',
      date: row.contributedOn || row.publishedAt?.slice(0, 10) || '',
      exactDate: Boolean(row.contributedOn && row.exactDate),
      publishedAt: row.publishedAt || '',
      featured: row.featured === true,
      reflections: [],
    };
    if (row.parentId) reflections.push({parentId: row.parentId, story});
    else stories.set(row.id, story);
  }
  reflections.sort((a, b) => a.story.date.localeCompare(b.story.date) || a.story.publishedAt.localeCompare(b.story.publishedAt));
  for (const {parentId, story} of reflections) stories.get(parentId)?.reflections.push(story);
  return { testimonies: [...stories.values()].sort((a, b) => b.publishedAt.localeCompare(a.publishedAt) || a.id.localeCompare(b.id)) };
}

export async function loadArchiveStats(client) {
  const { data, errors } = await client.queries.communityStats();
  if (errors?.length || !Array.isArray(data)) throw new Error('Could not load community totals');
  const counts = data.filter(row => row && Number.isFinite(row.count) && row.count >= 5);
  return {
    participants: counts.find(row => row.dimension === 'people')?.count ?? null,
    words: counts.filter(row => row.dimension === 'words' && row.label).map(row => ({word: row.label, count: row.count})).sort((a, b) => b.count - a.count || a.word.localeCompare(b.word)),
  };
}

export function formatStoryDate(story) {
  if (!story.date) return '';
  if (typeof story.date !== 'string') return '';
  const day = story.date.slice(0, 10);
  const date = new Date(day + 'T12:00:00Z');
  // JavaScript can silently roll February 30 into March.
  if (Number.isNaN(date.valueOf()) || date.toISOString().slice(0, 10) !== day) return '';
  return date.toLocaleDateString('en-US', {
    month: 'long', year: 'numeric', day: story.exactDate ? 'numeric' : undefined, timeZone: 'UTC',
  });
}

export const storyMeta = story => [story.role, story.age, story.country, formatStoryDate(story)].filter(Boolean).join(' · ');
