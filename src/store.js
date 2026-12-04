// Public archive and community totals come from Amplify. The editorial timeline ships with the site.
import { loadPublishedArchive, loadArchiveStats } from './public-archive.js';
import { getHarfClient } from './harf-client.js';

const meta = (name) => document.querySelector(`meta[name="${name}"]`)?.content;
const REFRESH_MS = Math.max(10, Number(meta('harf-refresh')) || 60) * 1000;

const channels = {};
const channel = (key) => (channels[key] ??= { subs: new Set(), data: null, sig: null, error: null, timer: null, loading: null });

// --- normalização: o site aceita dados incompletos sem quebrar -----------------------------------
const isoDate = (d) => (typeof d === 'string' && /^\d{4}-\d{2}-\d{2}/.test(d) ? d.slice(0, 10) : null);

function timeline(raw) {
  const kinds = Array.isArray(raw?.kinds) ? raw.kinds : [];
  let n = 0;
  const chapters = (Array.isArray(raw?.chapters) ? raw.chapters : []).map((c) => {
    const events = (Array.isArray(c.events) ? c.events : [])
      .filter((e) => e && isoDate(e.date) && e.title)
      .map((e) => {
        const [y, m, d] = isoDate(e.date).split('-').map(Number);
        return { ...e, y, m, d, t: y + (m - 1 + (d - 1) / 30.5) / 12, kind: e.kind || 'research', when: e.when || MONTHS[m - 1] };
      })
      .sort((a, b) => a.t - b.t);
    return { ...c, themes: c.themes || [], events };
  }).filter((c) => c.events.length);
  for (const c of chapters) for (const e of c.events) e.id = e.id || `e${++n}`;
  return { updatedAt: raw?.updatedAt || null, kinds, chapters, events: chapters.flatMap((c) => c.events) };
}

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
// --- carga e checagem periódica -----------------------------------------------------------------
function emit(key) {
  const ch = channel(key);
  for (const s of ch.subs) s.onData(ch.data);
}

async function load(key) {
  const ch = channel(key);
  if (ch.loading) return ch.loading;
  ch.loading = (async () => {
    try {
      let next;
      if (key === 'timeline') {
        const res = await fetch(meta('harf-timeline') || 'data/timeline.json', { cache: 'no-store' });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        next = timeline(await res.json());
      } else {
        const client = await getHarfClient();
        next = key === 'archive' ? await loadPublishedArchive(client) : await loadArchiveStats(client);
      }
      const signature = JSON.stringify(next);
      if (signature === ch.sig && !ch.error) return;
      ch.sig = signature;
      ch.data = next;
      ch.error = null;
      emit(key);
    } catch (err) {
      ch.error = err;
      for (const s of ch.subs) s.onError?.(err, Boolean(ch.data));
    } finally {
      ch.loading = null;
    }
  })();
  return ch.loading;
}

export function subscribe(key, onData, onError) {
  const ch = channel(key);
  const sub = { onData, onError };
  ch.subs.add(sub);
  if (ch.data) onData(ch.data);
  if (!ch.timer) {
    load(key);
    ch.timer = setInterval(() => { if (document.visibilityState === 'visible') load(key); }, REFRESH_MS);
  }
  return () => ch.subs.delete(sub);
}

export const retry = (key) => load(key);

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible') return;
  for (const [key, ch] of Object.entries(channels)) if (ch.timer) load(key);
});
