// Fonte de dados do site inteiro.
//
// Cada página assina um canal ("archive" para os depoimentos, "timeline" para os eventos) e é
// avisada sempre que chega coisa nova: na primeira carga e a cada nova checagem (por padrão, a
// cada 60 s, e também quando a aba volta a ficar visível). Nada do conteúdo fica escrito no HTML.
//
// Para ligar o site ao banco de verdade, basta trocar os endereços nas metas de cada página:
//   <meta name="harf-archive" content="https://.../archive.json">
//   <meta name="harf-timeline" content="https://.../timeline.json">
//   <meta name="harf-refresh" content="60">   (segundos entre checagens)
// O formato esperado está descrito em data/README.md.
import { countWords } from './words.js';

const meta = (name) => document.querySelector(`meta[name="${name}"]`)?.content;
const SOURCES = {
  archive: meta('harf-archive') || 'data/archive.json',
  timeline: meta('harf-timeline') || 'data/timeline.json',
};
const REFRESH_MS = Math.max(10, Number(meta('harf-refresh')) || 60) * 1000;

const channels = {};
const channel = (key) => (channels[key] ??= { subs: new Set(), data: null, sig: null, error: null, timer: null, loading: null });

// --- normalização: o site aceita dados incompletos sem quebrar -----------------------------------
const isoDate = (d) => (typeof d === 'string' && /^\d{4}-\d{2}-\d{2}/.test(d) ? d.slice(0, 10) : null);

const NORMALIZE = {
  archive(raw) {
    const list = (Array.isArray(raw?.testimonies) ? raw.testimonies : [])
      .filter((t) => t && t.id != null && typeof t.text === 'string' && t.text.trim())
      .map((t) => {
        const themes = [t.theme, ...(t.also || []), ...(t.themes || [])].filter((x, i, a) => x && a.indexOf(x) === i);
        const date = isoDate(t.date);
        return {
          ...t,
          id: String(t.id),
          theme: themes[0] || 'Other',
          themes: themes.length ? themes : ['Other'],
          date,
          year: date ? Number(date.slice(0, 4)) : t.year || null,
          role: t.role || 'Participant',
          age: t.age || '',
          country: t.country || '',
          body: Array.isArray(t.body) && t.body.length ? t.body : null,
        };
      });
    list.sort((a, b) => (b.date || '').localeCompare(a.date || ''));
    const words = Array.isArray(raw?.words) ? raw.words.filter((w) => w && w.word && w.count > 0) : null;
    return {
      updatedAt: raw?.updatedAt || null,
      participants: Number.isFinite(raw?.participants) ? raw.participants : list.length,
      testimonies: list,
      // contagem de palavras: se o servidor mandar já agregada (de todos os textos, com limite de
      // privacidade), usa a dele; senão conta aqui mesmo, só nos textos publicados
      words: words || countWords(list),
      wordsFromServer: Boolean(words),
    };
  },

  timeline(raw) {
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
  },
};

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const monthYear = (date) => (date ? `${MONTHS[Number(date.slice(5, 7)) - 1]} ${date.slice(0, 4)}` : '');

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
      const res = await fetch(SOURCES[key], { cache: 'no-store' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const text = await res.text();
      if (text === ch.sig) return; // nada mudou desde a última checagem
      ch.sig = text;
      ch.data = NORMALIZE[key](JSON.parse(text));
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
