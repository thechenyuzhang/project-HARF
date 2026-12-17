import test from 'node:test';
import assert from 'node:assert/strict';
import { formatStoryDate, loadArchiveStats, loadPublishedArchive } from '../src/public-archive.js';

const row = (id, fields = {}) => ({
  id, text: 'Published excerpt', publishedAt: '2026-03-01T10:11:12Z', ...fields,
});
const clientFor = list => ({ models: { Excerpt: { list } } });

test('loads every public page, joins reviewed reflections, and excludes fictional stories', async () => {
  const early = row('first-reflection', { parentId: 'story', contributedOn: '2026-01-01' });
  const story = row('story', {
    title: 'Edited title', text: 'Edited excerpt', body: 'First paragraph\n\nSecond paragraph',
    participantCategory: 'Educator', ageRange: '35–44', country: 'Brazil', language: 'pt',
    contributedOn: '2025-12-11', exactDate: true, creditName: 'Credited author', creditLine: 'Edited byline',
    themes: [null, 'Trust', 'Trust', 'Work'], featured: true,
  });
  const calls = [];
  const client = clientFor(async ({ nextToken, authMode, selectionSet }) => {
    calls.push(nextToken);
    assert.equal(authMode, 'identityPool');
    assert.ok(selectionSet.includes('parentId') && selectionSet.includes('synthetic'));
    return nextToken
      ? { data: [story, early, row('later', {publishedAt: '2026-04-01T12:00:00Z'}), row('orphan', {parentId: 'missing'}), row('sample-child', {parentId:'fiction'})] }
      : { data: [early, row('late-reflection', {parentId: 'story', contributedOn: '2026-02-01'}), row('fiction', {synthetic:true}), row('fake-reflection', { parentId:'story', synthetic:true })], nextToken:'next-page' };
  });
  const { testimonies } = await loadPublishedArchive(client);
  assert.deepEqual(calls, [undefined, 'next-page']);
  assert.deepEqual(testimonies.map(t => t.id), ['later', 'story']);
  const result = testimonies[1];
  assert.equal(result.title, 'Edited title');
  assert.equal(result.text, 'Edited excerpt');
  assert.equal(result.credit, 'Credited author · Edited byline');
  assert.equal(result.featured, true);
  assert.deepEqual(result.body, ['First paragraph','Second paragraph']);
  assert.deepEqual(result.themes, ['Trust','Work']);
  assert.deepEqual([result.role, result.age, result.country, result.language], ['Educator', '35–44', 'Brazil', 'pt']);
  assert.equal(formatStoryDate(result), 'December 11, 2025');
  assert.equal(formatStoryDate(testimonies[0]), 'April 2026');
  assert.deepEqual(result.reflections.map(t => t.id), ['first-reflection','late-reflection']);
});

test('produces a genuine empty archive and distinguishes query failures, even after partial results', async () => {
  assert.deepEqual(await loadPublishedArchive(clientFor(async () => ({data:[null, row('sample', {synthetic:true})]}))), {testimonies:[]});
  await assert.rejects(loadPublishedArchive(clientFor(async ({nextToken}) => nextToken ? {data:[], errors:[{message:'unavailable'}]} : {data:[row('first')],nextToken:'page-2'})));
  await assert.rejects(loadPublishedArchive(clientFor(async () => ({data:[],nextToken:'repeated'}))));
});

test('shows only server-supplied privacy-protected participant and word totals', async () => {
  const query = data => ({queries:{communityStats: async () => ({ data })}});
  assert.deepEqual(await loadArchiveStats(query([])), {participants:null,words:[]});
  assert.deepEqual(await loadArchiveStats(query([
    {dimension:'people',label:'participants',count:15}, {dimension:'words',label:'trust',count:10},
    {dimension:'tone',label:'mixed',count:35}, {dimension:'words',label:'suppressed',count:1},
  ])), { participants:15, words:[{word:'trust',count:10}] });
});

test('keeps valid leap days and omits invalid dates without revealing a day', () => {
  assert.equal(formatStoryDate({date:'2024-02-29', exactDate:true}), 'February 29, 2024');
  assert.equal(formatStoryDate({date:'2024-02-29'}), 'February 2024');
  assert.equal(formatStoryDate({date:'2025-02-29'}), '');
  assert.equal(formatStoryDate({date:'2024-02-30', exactDate:true}), '');
  assert.equal(formatStoryDate({date:42}), '');
});
