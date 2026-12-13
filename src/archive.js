// O arquivo: nuvem de palavras, filtros por tema, busca e todos os depoimentos.
// Tudo vem da fonte de dados (store.js). Quando chegam depoimentos novos, a nuvem e as contagens
// mudam na hora; a lista não pula embaixo de quem está lendo: aparece um aviso para mostrá-los.
import { subscribe, retry } from './store.js';
import { THEMES, themeIcon } from './shapes.js';
import { layoutCircle } from './words.js';
import { openReader, updateReader } from './reader.js';

import { formatStoryDate, storyMeta } from './public-archive.js';

const $ = (s, root = document) => root.querySelector(s);
const NS = 'http://www.w3.org/2000/svg';
const PAGE = 12;
const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const BOX = '<svg class="ink-box" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d="M-3 1.6 C 28 0.6, 66 2.2, 102 0.8" /><path d="M-1 98.8 C 30 99.8, 72 98, 104 99.4" /><path d="M2 -2.5 C 0.6 30, 3.2 68, 1.6 102.5" /><path class="ink-box__heavy" d="M98.4 -3.5 C 99.6 28, 97.2 70, 98.8 104" /></svg>';
// a mesma moldura para a folha larga do destaque: as medidas são em % da folha, então numa folha
// três vezes mais larga os traços precisam de números menores para sobrar o mesmo tanto
const BOX_WIDE = '<svg class="ink-box" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d="M-0.9 1.5 C 28 0.6, 66 2.1, 100.7 0.8" /><path d="M-0.4 98.8 C 30 99.8, 72 98.1, 101.2 99.4" /><path d="M0.6 -2.6 C 0.2 30, 0.9 68, 0.45 102.6" /><path class="ink-box__heavy" d="M99.55 -3.4 C 99.9 28, 99.2 70, 99.65 103.8" /></svg>';

const ui = {
  people: $('.words__people'),
  cloud: $('.cloud'),
  tip: $('.words__tip'),
  empty: $('.words__empty'),
  note: $('.words__note'),
  themes: $('.themes'),
  search: $('.stories__search input'),
  order: $('.stories__order select'),
  status: $('.stories__status'),
  featured: $('.stories__featured'),
  title: $('.stories__title'),
  grid: $('.stories__grid'),
  more: $('.stories__more'),
  fresh: $('.fresh'),
};

const params = new URLSearchParams(window.location.search);
const state = { theme: params.get('theme'), q: params.get('q') || '', order: 'new', shown: PAGE };
ui.search.value = state.q;

let stats = null;
let data = null; // o que chegou da fonte
let listed = []; // depoimentos que a lista já mostra (os recém-chegados esperam o clique no aviso)
let seen = null; // ids já vistos nesta visita
const fresh = new Set(); // ids que chegaram durante a visita (ganham a marca "New")

// --- utilidades --------------------------------------------------------------------------------
const el = (tag, cls, text) => Object.assign(document.createElement(tag), cls ? { className: cls } : {}, text != null ? { textContent: text } : {});
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const allThemes = () => {
  const extra = [...new Set(data.testimonies.flatMap((t) => t.themes))].filter((t) => !THEMES.includes(t)).sort();
  return [...THEMES, ...extra];
};
const wordRe = (w) => new RegExp(`(^|[^a-zà-öø-ÿ])${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`, 'i');

function matches(t) {
  if (state.theme && !t.themes.includes(state.theme)) return false;
  const q = state.q.trim();
  if (!q) return true;
  const hay = [t.title, t.text, ...(t.body || []), t.credit, t.role, t.country, ...t.themes, ...t.reflections.flatMap(r => [r.title, r.text, ...(r.body || [])])].join(' ');
  return q.split(/\s+/).every((part) => wordRe(part).test(hay));
}

// --- nuvem de palavras -------------------------------------------------------------------------
// Um círculo desenhado à mão com as palavras dentro. As mais usadas ficam maiores e perto do centro;
// o círculo cresce quando chegam palavras novas.
const canvas = document.createElement('canvas').getContext('2d');

function styleFor(w, i, max, min, small) {
  const k = max === min ? 0.4 : ((w.count - min) / (max - min)) ** 0.75;
  const [lo, hi] = small ? [15, 34] : [17, 46];
  const size = Math.round(lo + k * (hi - lo));
  return {
    size,
    font: `italic ${i < 3 || k >= 0.45 ? 600 : 400} ${size}px Fraunces`,
    // as três mais usadas em ferrugem, o resto em tinta café
    color: i < 3 ? 'var(--harf-ferrugem)' : 'var(--harf-cafe)',
  };
}

// tamanho real da palavra desenhada (inclusive a inclinação do itálico e as pernas do g e do j)
function measureWord(w) {
  canvas.font = w.font;
  const m = canvas.measureText(w.word);
  const left = m.actualBoundingBoxLeft || 0;
  const ascent = m.actualBoundingBoxAscent || w.size * 0.72;
  return { width: left + (m.actualBoundingBoxRight || m.width), height: ascent + (m.actualBoundingBoxDescent || w.size * 0.22), ascent, left };
}

// círculo feito à mão, em coordenadas de raio 1 (o tamanho vem de um scale() no CSS):
// o raio oscila um pouco e o traço passa do ponto de partida, como um círculo riscado a lápis
function ring(seed, { from = 0, sweep = 2 * Math.PI, drift = 0, wobble = 0.011, closed = false } = {}) {
  let s = seed;
  const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  const p1 = rnd() * 6.283, p2 = rnd() * 6.283;
  const n = 36;
  const pts = [...Array(closed ? n : n + 1)].map((_, i) => {
    const f = i / n;
    const a = from + f * sweep;
    const r = 1 + wobble * (Math.sin(3 * a + p1) + 0.6 * Math.sin(5 * a + p2)) + drift * (f - 0.5);
    return [Math.cos(a) * r, Math.sin(a) * r];
  });
  const at = (i) => (closed ? pts[(i + pts.length) % pts.length] : pts[Math.max(0, Math.min(pts.length - 1, i))]);
  const f = (p) => `${p[0].toFixed(4)} ${p[1].toFixed(4)}`;
  let d = `M${f(pts[0])}`;
  for (let i = 0; i < (closed ? pts.length : pts.length - 1); i++) {
    const p0 = at(i - 1), q1 = at(i), q2 = at(i + 1), p3 = at(i + 2);
    d += ` C${f([q1[0] + (q2[0] - p0[0]) / 6, q1[1] + (q2[1] - p0[1]) / 6])} ${f([q2[0] - (p3[0] - q1[0]) / 6, q2[1] - (p3[1] - q1[1]) / 6])} ${f(q2)}`;
  }
  return closed ? `${d} Z` : d;
}

const svg = (name, attrs = {}) => {
  const e = document.createElementNS(NS, name);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  return e;
};
const cloudBits = {
  ring: svg('g', { class: 'cloud__ring', 'aria-hidden': 'true' }),
  words: svg('g', { class: 'cloud__words' }),
  nodes: new Map(), // palavra -> <text>
};
cloudBits.ring.append(
  svg('path', { class: 'cloud__fill', d: ring(4, { closed: true }) }),
  svg('path', { class: 'cloud__line', d: ring(4, { from: -1.95, sweep: 2 * Math.PI + 0.55, drift: 0.034 }) }),
  svg('path', { class: 'cloud__line cloud__line--soft', d: ring(9, { from: 0.15, sweep: 2.1, drift: 0.02, wobble: 0.016 }) }),
);
ui.cloud.append(cloudBits.ring, cloudBits.words);

let lastRadius = 0; // o círculo não encolhe durante a visita: só cresce quando chegam palavras
let lastSmall = null;

async function drawCloud() {
  // quanto mais gente participa, mais palavras cabem: a nuvem cresce com o arquivo
  const small = ui.cloud.parentElement.clientWidth < 640;
  if (small !== lastSmall) { lastSmall = small; lastRadius = 0; }
  const limit = small ? 24 : 150;
  const words = stats.words.slice(0, limit);
  ui.people.replaceChildren();
  if (stats.participants !== null) {
    ui.people.append(el('span', 'words__n', `About ${stats.participants}`), ' people have taken part');
  }
  ui.note.textContent = words.length
    ? 'Words used by at least five participants. Counts are rounded and include people whose stories are private.'
    : '';
  ui.empty.hidden = words.length > 0;
  ui.cloud.hidden = !words.length;
  if (!words.length) return;
  const snapshot = stats;

  await Promise.all([document.fonts.load('italic 600 40px Fraunces'), document.fonts.load('italic 400 40px Fraunces')]).catch(() => {});
  if (snapshot !== stats) return;
  const max = words[0].count;
  const min = words[words.length - 1].count;
  const styled = words.map((w, i) => ({ ...w, ...styleFor(w, i, max, min, small) }));
  const layout = layoutCircle(styled, measureWord);
  const { placed } = layout;
  const radius = Math.max(layout.radius, lastRadius);
  lastRadius = radius;

  // a área cresce com o círculo: no tamanho natural até caber na largura, depois encolhe junto
  const half = Math.ceil(radius * 1.06 + 8);
  ui.cloud.setAttribute('viewBox', `${-half} ${-half} ${half * 2} ${half * 2}`);
  ui.cloud.style.setProperty('--w', `${half * 2}px`);
  cloudBits.ring.style.transform = `scale(${radius.toFixed(1)})`;

  const keep = new Set();
  placed.forEach((p, i) => {
    keep.add(p.word);
    let t = cloudBits.nodes.get(p.word);
    const isNew = !t;
    if (isNew) {
      t = svg('text', { class: 'cloud__word', tabindex: i < 40 ? '0' : '-1', role: 'button' });
      t.textContent = p.word;
      cloudBits.nodes.set(p.word, t);
      cloudBits.words.append(t);
    }
    t.setAttribute('aria-label', `${p.word}, ${countLabel(p.count)}. Show these stories.`);
    t.dataset.count = p.count;
    t.style.font = p.font;
    t.style.fill = p.color;
    t.style.transform = `translate(${(p.x + p.left).toFixed(1)}px, ${(p.y + p.ascent).toFixed(1)}px)`;
    if (isNew && seen) { // chegou agora: aparece devagar
      t.classList.add('is-arriving');
      requestAnimationFrame(() => requestAnimationFrame(() => t.classList.remove('is-arriving')));
    }
  });
  for (const [w, t] of cloudBits.nodes) if (!keep.has(w)) { t.remove(); cloudBits.nodes.delete(w); }
}

const countLabel = n => `used by about ${n} people`;

function showTip(t) {
  ui.tip.textContent = `“${t.textContent}”, ${countLabel(Number(t.dataset.count))}`;
  ui.tip.hidden = false;
  const box = ui.cloud.parentElement.getBoundingClientRect();
  const r = t.getBoundingClientRect();
  const w = ui.tip.offsetWidth;
  ui.tip.style.left = `${Math.max(8, Math.min(box.width - w - 8, r.left + r.width / 2 - box.left - w / 2))}px`;
  ui.tip.style.top = `${r.top - box.top - ui.tip.offsetHeight - 8}px`;
}
ui.cloud.addEventListener('pointerover', (e) => { const t = e.target.closest('.cloud__word'); if (t) showTip(t); });
ui.cloud.addEventListener('pointerout', (e) => { if (e.target.closest('.cloud__word')) ui.tip.hidden = true; });
ui.cloud.addEventListener('focusin', (e) => { const t = e.target.closest('.cloud__word'); if (t) showTip(t); });
ui.cloud.addEventListener('focusout', () => { ui.tip.hidden = true; });

// clicar numa palavra mostra as histórias que a usam
function pickWord(word) {
  // a nuvem é do arquivo inteiro, então a palavra procura em todos os temas
  if (!data) return;
  state.theme = null;
  state.q = word;
  ui.search.value = word;
  state.shown = PAGE;
  drawThemes();
  drawList();
  document.getElementById('stories').scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
}
ui.cloud.addEventListener('click', (e) => { const t = e.target.closest('.cloud__word'); if (t) pickWord(t.textContent); });
ui.cloud.addEventListener('keydown', (e) => {
  if (e.key !== 'Enter' && e.key !== ' ') return;
  const t = e.target.closest('.cloud__word');
  if (t) { e.preventDefault(); pickWord(t.textContent); }
});

// --- filtros por tema --------------------------------------------------------------------------
function drawThemes() {
  const n = (th) => listed.filter((t) => t.themes.includes(th)).length;
  const chip = (th, label, count, icon) => {
    const b = el('button', 'theme-chip');
    b.type = 'button';
    b.dataset.theme = th || '';
    b.setAttribute('aria-pressed', String((state.theme || '') === (th || '')));
    b.innerHTML = `${icon || ''}<span>${esc(label)}</span> <span class="theme-chip__n">${count}</span>`;
    return b;
  };
  ui.themes.replaceChildren(
    chip(null, 'All', listed.length),
    ...allThemes().map((th) => chip(th, th, n(th), themeIcon(th))),
  );
}
ui.themes.addEventListener('click', (e) => {
  const b = e.target.closest('.theme-chip');
  if (!b) return;
  state.theme = b.dataset.theme || null;
  state.shown = PAGE;
  const url = new URL(window.location.href);
  if (state.theme) url.searchParams.set('theme', state.theme); else url.searchParams.delete('theme');
  history.replaceState(null, '', url);
  drawThemes();
  drawList();
});

// --- lista de depoimentos ----------------------------------------------------------------------
function card(t, { big = false } = {}) {
  const a = el('article', `story${big ? ' story--featured' : ''}${fresh.has(t.id) ? ' is-new' : ''}`);
  a.id = `story-${t.id}`;
  a.insertAdjacentHTML('beforeend', big ? BOX_WIDE : BOX);
  if (big) { const tape = el('span', 'story__tape'); tape.setAttribute('aria-hidden', 'true'); a.append(tape); }
  if (fresh.has(t.id)) a.append(el('p', 'story__new', 'New'));
  const themes = el('p', 'story__themes');
  themes.innerHTML = t.themes.map((th) => `<span>${themeIcon(th)}${esc(th)}</span>`).join('');
  const quote = el('blockquote', 'story__quote', t.text);
  a.append(themes);
  if (t.title) a.append(el('h3', 'story__title', t.title));
  a.append(quote);
  if (t.body && t.title) {
    // trecho do texto longo: o destaque mostra mais, porque tem a largura da página
    const first = t.body[0];
    const max = big ? 380 : 220;
    a.append(el('p', 'story__excerpt', first.length > max ? `${first.slice(0, max).trimEnd()}…` : first));
  }
  const meta = el('p', 'story__meta');
  if (t.credit) a.append(el('p', 'story__credit', t.credit));
  meta.append(el('span', 'story__who', [t.role, t.age, t.country].filter(Boolean).join(', ')), el('span', 'story__when', formatStoryDate(t)));
  a.append(meta);
  for (const reflection of t.reflections) {
    const section = el('section', 'story__reflection');
    section.append(el('h4', '', reflection.title || 'Later reflection'), el('p', 'story__meta', [reflection.credit, storyMeta(reflection)].filter(Boolean).join(' · ')), el('blockquote', '', reflection.text));
    a.append(section);
  }
  const actions = el('div', 'story__actions');
  if (t.body || t.reflections.length) {
    const read = el('button', 'link-button', 'Read the full testimony');
    read.type = 'button';
    read.addEventListener('click', () => openReader(t));
    actions.append(read);
  }
  const star = el('a', 'link-button', 'Find its star');
  star.href = `./#star=${encodeURIComponent(t.id)}`;
  actions.append(star);
  a.append(actions);
  return a;
}

function drawList() {
  if (!data) return;
  const sorted = state.order === 'new' ? listed : [...listed].reverse();
  const results = sorted.filter(matches);
  const filtering = Boolean(state.theme || state.q.trim());

  const featured = results.filter(t => t.featured);
  ui.featured.replaceChildren(...(featured.length ? [el('h2', 'stories__label', 'Featured'), ...featured.map(t => card(t, { big: true }))] : []));
  const rest = results.filter(t => !t.featured);

  ui.title.textContent = filtering ? 'Stories found' : 'All stories';
  ui.grid.replaceChildren(...rest.slice(0, state.shown).map((t) => card(t)));
  ui.more.hidden = rest.length <= state.shown;

  ui.status.replaceChildren();
  if (listed.length === 0) {
    ui.status.textContent = 'No stories yet. The first ones appear here as soon as they are published.';
  } else if (results.length === 0) {
    ui.status.append(`No stories match${state.q ? ` “${state.q.trim()}”` : ''}${state.theme ? ` in ${state.theme}` : ''}. `);
    const clear = el('button', 'link-button', 'Show all stories');
    clear.type = 'button';
    clear.addEventListener('click', clearFilters);
    ui.status.append(clear);
  } else if (filtering) {
    ui.status.append(`${results.length} ${results.length === 1 ? 'story' : 'stories'}${state.q.trim() ? ` mentioning “${state.q.trim()}”` : ''}${state.theme ? ` in ${state.theme}` : ''}. `);
    const clear = el('button', 'link-button', 'Clear');
    clear.type = 'button';
    clear.addEventListener('click', clearFilters);
    ui.status.append(clear);
  }
}

function clearFilters() {
  state.theme = null;
  state.q = '';
  ui.search.value = '';
  state.shown = PAGE;
  const url = new URL(window.location.href);
  url.searchParams.delete('theme');
  url.searchParams.delete('q');
  history.replaceState(null, '', url);
  drawThemes();
  drawList();
}

let typing;
ui.search.addEventListener('input', () => {
  clearTimeout(typing);
  typing = setTimeout(() => { state.q = ui.search.value; state.shown = PAGE; drawList(); }, 150);
});
ui.order.addEventListener('change', () => { state.order = ui.order.value; drawList(); });
ui.more.addEventListener('click', () => {
  const first = ui.grid.children.length;
  state.shown += PAGE;
  drawList();
  ui.grid.children[first]?.querySelector('button, a')?.focus({ preventScroll: true });
});

// aviso de histórias novas: só entram na lista quando a pessoa pede
function showFresh() {
  const waiting = data.testimonies.filter((t) => !listed.some((x) => x.id === t.id)).length;
  ui.fresh.hidden = waiting === 0;
  ui.fresh.textContent = waiting === 1 ? '1 new story. Show it' : `${waiting} new stories. Show them`;
}
ui.fresh.addEventListener('click', () => {
  listed = data.testimonies;
  ui.fresh.hidden = true;
  drawThemes();
  drawList();
  document.getElementById('stories').scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
});

let wasSmall = null;
window.addEventListener('resize', () => {
  const small = ui.cloud.parentElement.clientWidth < 640;
  if (stats && small !== wasSmall) { wasSmall = small; drawCloud(); }
});

// --- dados -------------------------------------------------------------------------------------
subscribe('archive', (next) => {
  data = next;
  updateReader(data.testimonies);
  const ids = new Set(data.testimonies.map((t) => t.id));
  if (!seen) {
    seen = ids;
    listed = data.testimonies;
  } else {
    for (const id of ids) if (!seen.has(id)) { fresh.add(id); seen.add(id); }
    // textos editados ou retirados entram na hora; os novos esperam o aviso
    const byId = new Map(data.testimonies.map((t) => [t.id, t]));
    listed = listed.filter((t) => byId.has(t.id)).map((t) => byId.get(t.id));
    if (listed.length === 0) listed = data.testimonies;
  }
  drawThemes();
  drawList();
  showFresh();
}, (err, hasData) => {
  if (hasData) return;
  ui.status.replaceChildren('We couldn’t load the archive just now. ');
  const again = el('button', 'link-button', 'Try again');
  again.type = 'button';
  again.addEventListener('click', () => retry('archive'));
  ui.status.append(again);
});

subscribe('stats', (next) => {
  stats = next;
  document.querySelector('.words').hidden = !stats.participants && !stats.words.length;
  drawCloud();
}, () => { if (!stats) document.querySelector('.words').hidden = true; });
