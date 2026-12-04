// Timeline: os capítulos e eventos vêm da fonte de dados (data/timeline.json) e se redesenham
// quando ela muda. Visão geral com um ponto por evento, filtro por tipo, fundo que muda de tom a
// cada capítulo e ilustrações que se desenham traço a traço quando aparecem.
import { subscribe, retry } from './store.js';
import { ART, blob, sparks } from './timeline-art.js';

const root = document.documentElement;
const $ = (s) => document.querySelector(s);
const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const nav = $('.site-nav');
const overview = $('.overview');
const inner = $('.overview__inner');
const plot = $('.overview__plot');
const marker = $('.overview__now');
const tip = $('.overview__tip');
const dotList = $('.overview__dots');
const yearList = $('.overview__years');
const kindsBox = $('.kinds');
const status = $('.kinds__status');
const chaptersBox = $('.tl-chapters');

const BOX = '<svg class="ink-box" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d="M-3 4 C 28 1.5, 66 5.5, 102 2" /><path d="M-1 97 C 30 99.5, 72 95, 104 98.5" /><path d="M2 -7 C 0.6 30, 3.2 68, 1.6 106" /><path class="ink-box__heavy" d="M98.4 -10 C 99.6 28, 97.2 70, 98.8 112" /></svg>';
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

let data = null;
let kind = 'all';
let chapters = [];
let events = [];
let dots = new Map();
let yearLinks = [];
let kindButtons = [];

// --- desenho a partir dos dados ----------------------------------------------------------------
function render() {
  const all = data.events;
  const kinds = data.kinds;
  const labelOf = Object.fromEntries(kinds.map((k) => [k.id, k.one || k.label]));
  if (!kinds.some((k) => k.id === kind)) kind = 'all';

  // eixo: do começo do primeiro ano ao fim do último
  const first = Math.min(...all.map((e) => e.y));
  const last = Math.max(...all.map((e) => e.y), new Date().getFullYear());
  const span = last - first + 1;
  const xOf = (t) => ((t - first) / span) * 100;

  // pontos que caem perto demais (menos de ~1,2 mês) sobem um andar
  const placed = [];
  for (const e of [...all].sort((a, b) => a.t - b.t)) {
    let lvl = 0;
    while (placed.some((o) => o.lvl === lvl && Math.abs(o.t - e.t) < 0.1)) lvl += 1;
    e.lvl = lvl;
    placed.push(e);
  }
  plot.style.setProperty('--levels', Math.max(1, ...all.map((e) => e.lvl + 1)));
  plot.style.setProperty('--ticks', `${100 / span}%`);
  dotList.innerHTML = all.map((e) =>
    `<li><a class="overview__dot k-${esc(e.kind)}" href="#${e.id}" tabindex="-1" data-id="${e.id}" data-label="${esc(e.when)} ${e.y}" data-title="${esc(e.title)}" style="--x: ${xOf(e.t).toFixed(2)}%; --lvl: ${e.lvl}"></a></li>`).join('');
  const firstOfYear = {};
  for (const e of all) firstOfYear[e.y] ??= e.id;
  yearList.innerHTML = [...Array(span)].map((_, i) => first + i).filter((y) => firstOfYear[y]).map((y) =>
    `<li style="--x: ${xOf(y + 0.5).toFixed(1)}%"><a href="#${firstOfYear[y]}" data-year="${y}">${y}</a></li>`).join('');

  // filtro por tipo
  const count = (id) => all.filter((e) => e.kind === id).length;
  kindsBox.innerHTML = `<button type="button" class="kind" data-kind="all" aria-pressed="${kind === 'all'}">All <span class="kind__n">${all.length}</span></button>` +
    kinds.map((k) => `<button type="button" class="kind" data-kind="${esc(k.id)}" data-label="${esc(k.label)}" aria-pressed="${kind === k.id}"><span class="kind__dot k-${esc(k.id)}" aria-hidden="true"></span>${esc(k.label)} <span class="kind__n">${count(k.id)}</span></button>`).join('');

  // capítulos
  chaptersBox.innerHTML = data.chapters.map((c, ci) => {
    const evs = c.events.map((e, i) => `
      <li class="ev${i === 0 ? ' is-first' : ''}${e.kind === 'harf' ? ' ev--harf' : ''}" id="${e.id}" data-kind="${esc(e.kind)}">
        <span class="ev__dot k-${esc(e.kind)}" aria-hidden="true"></span>
        <p class="ev__meta"><span class="ev__when"><span>${esc(e.when)}</span> ${e.y}</span><span class="ev__kind">${esc(labelOf[e.kind] || (e.kind === 'harf' ? 'Harf' : e.kind))}</span></p>
        <h3 class="ev__title">${esc(e.title)}</h3>
        <p class="ev__text">${esc(e.text)}</p>
      </li>`).join('');
    const archive = c.themes.length
      ? `<p class="chapter__archive">Testimonies about this time: ${c.themes.map((t) => `<a href="archive.html?theme=${encodeURIComponent(t)}">${esc(t)}</a>`).join(', ')}</p>`
      : '';
    const cta = c.cta === 'share' ? `<a class="ink-button ink-button--solid" href="share.html">${BOX}<span>Share your story</span></a>` : '';
    return `
      <section class="chapter chapter--${esc(c.tone || 'sand')}" id="y${esc(c.id)}" data-bg="${esc(c.bg || '')}" aria-labelledby="c${esc(c.id)}">
        <div class="chapter__aside">
          <p class="chapter__years">${esc(c.years)}</p>
          <h2 class="chapter__name" id="c${esc(c.id)}">${esc(c.name)}</h2>
          <p class="chapter__note">${esc(c.note)}</p>
          <svg class="chapter__art" viewBox="-20 -10 440 360" role="img" aria-label="Hand-drawn illustration for ${esc(c.name)}">
            <path class="chapter__blob" d="${blob(ci * 7 + 3)}" />
            <g class="chapter__sparks">${sparks(ci * 11 + 5)}</g>
            <g filter="url(#tl-brush)">${ART[c.art] || ''}</g>
          </svg>
          ${archive}
          ${cta}
        </div>
        <ol class="chapter__events">${evs}
        </ol>
      </section>`;
  }).join('');

  chapters = [...document.querySelectorAll('.chapter')];
  events = [...document.querySelectorAll('.ev')];
  dots = new Map([...document.querySelectorAll('.overview__dot')].map((d) => [d.dataset.id, d]));
  yearLinks = [...document.querySelectorAll('.overview__years a')];
  kindButtons = [...document.querySelectorAll('.kind')];

  setKind(kind, { quiet: true });
  drawOn();
  measure();
}

// --- medidas: altura do menu preso e da visão geral (o resto se alinha por elas) -----------------
let tops = [];
const cache = () => {
  tops = events.filter((e) => !e.hidden).map((e) => [e, e.getBoundingClientRect().top + window.scrollY]);
};
function measure() {
  if (nav) root.style.setProperty('--stuck-h', `${Math.round(nav.getBoundingClientRect().height)}px`);
  if (overview) root.style.setProperty('--ov-h', `${Math.round(overview.getBoundingClientRect().height)}px`);
  cache();
  current = undefined;
  update();
}

// --- onde a pessoa está: o último evento que já passou da linha de leitura ------------------------
let current;
function update() {
  const line = window.scrollY + window.innerHeight * 0.38;
  let found = null;
  for (const [e, top] of tops) {
    if (top <= line) found = e;
    else break;
  }
  if (found === current) return;
  current = found;

  for (const d of dots.values()) d.removeAttribute('aria-current');
  const dot = found && dots.get(found.id);
  if (dot) {
    dot.setAttribute('aria-current', 'true');
    marker.style.setProperty('--x', dot.style.getPropertyValue('--x'));
  }
  marker.classList.toggle('is-on', Boolean(dot));

  const year = found ? found.querySelector('.ev__when').textContent.trim().slice(-4) : null;
  for (const a of yearLinks) {
    if (a.dataset.year === year) {
      a.setAttribute('aria-current', 'true');
      const list = a.closest('ol');
      if (list.scrollWidth > list.clientWidth) list.scrollTo({ left: a.offsetLeft - list.clientWidth / 2 + a.offsetWidth / 2, behavior: reduce ? 'auto' : 'smooth' });
    } else {
      a.removeAttribute('aria-current');
    }
  }

  const chapter = found?.closest('.chapter');
  document.body.style.setProperty('--tl-bg', chapter ? chapter.dataset.bg : '');
}

let ticking = false;
window.addEventListener('scroll', () => {
  if (ticking) return;
  ticking = true;
  setTimeout(() => { ticking = false; update(); }, 60);
}, { passive: true });
window.addEventListener('resize', () => data && measure());
window.addEventListener('load', () => data && measure());
document.fonts?.ready.then(() => data && measure());

// --- pular para um evento: rola até ele e o destaca por um instante -------------------------------
function jumpTo(id) {
  const target = document.getElementById(id);
  if (!target) return;
  target.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
  target.classList.remove('is-flash');
  void target.offsetWidth;
  target.classList.add('is-flash');
  history.replaceState(null, '', `#${id}`);
}
overview.addEventListener('click', (e) => {
  const a = e.target.closest('a[href^="#"]');
  if (!a) return;
  e.preventDefault();
  jumpTo(a.hash.slice(1));
});

// --- dica ao passar o mouse sobre um ponto ------------------------------------------------------
const showTip = (dot) => {
  tip.querySelector('.overview__tip-when').textContent = dot.dataset.label;
  tip.querySelector('.overview__tip-title').textContent = dot.dataset.title;
  tip.hidden = false;
  const box = inner.getBoundingClientRect();
  const r = dot.getBoundingClientRect();
  const w = tip.offsetWidth;
  tip.style.left = `${Math.max(8, Math.min(box.width - w - 8, r.left + r.width / 2 - box.left - w / 2))}px`;
};
inner.addEventListener('pointerover', (e) => {
  const dot = e.target.closest('.overview__dot');
  if (dot && !dot.classList.contains('is-off')) showTip(dot);
});
inner.addEventListener('pointerout', (e) => {
  if (e.target.closest('.overview__dot')) tip.hidden = true;
});

// --- filtro por tipo de evento ------------------------------------------------------------------
function setKind(next, { quiet = false } = {}) {
  kind = next;
  for (const b of kindButtons) b.setAttribute('aria-pressed', String(b.dataset.kind === kind));
  let shown = 0;
  for (const e of events) {
    const ok = kind === 'all' || e.dataset.kind === kind || e.dataset.kind === 'harf';
    e.hidden = !ok;
    if (ok && e.dataset.kind !== 'harf') shown++;
    dots.get(e.id)?.classList.toggle('is-off', !ok);
  }
  for (const c of chapters) {
    const visible = [...c.querySelectorAll('.ev')].filter((e) => !e.hidden);
    c.hidden = visible.length === 0;
    c.querySelectorAll('.ev').forEach((e) => e.classList.toggle('is-first', e === visible[0]));
  }
  const label = kindButtons.find((b) => b.dataset.kind === kind)?.dataset.label || '';
  status.textContent = kind === 'all' ? '' : `Showing ${shown}: ${label}.`;
  if (!quiet) measure();
}
kindsBox.addEventListener('click', (e) => {
  const b = e.target.closest('.kind');
  if (b) setKind(b.dataset.kind);
});

// --- desenho traço a traço ----------------------------------------------------------------------
let io;
function drawOn() {
  const arts = document.querySelectorAll('.chapter__art');
  if (!arts.length || reduce || !('IntersectionObserver' in window)) return;
  for (const art of arts) {
    for (const node of art.querySelectorAll('.ink > *, .chalk > *:not(.no-draw)')) node.setAttribute('pathLength', '1');
  }
  root.classList.add('tl-draw');
  io?.disconnect();
  io = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (e.isIntersecting) {
        e.target.classList.add('is-in');
        io.unobserve(e.target);
      }
    }
  }, { threshold: 0.3 });
  arts.forEach((a) => io.observe(a));
}

// --- dados ---------------------------------------------------------------------------------------
subscribe('timeline', (next) => {
  const firstLoad = !data;
  data = next;
  // guarda onde a pessoa estava lendo, para a atualização não tirar a página do lugar
  const anchor = current?.id;
  const offset = current ? current.getBoundingClientRect().top : 0;
  render();
  if (firstLoad && window.location.hash) {
    document.getElementById(window.location.hash.slice(1))?.scrollIntoView({ block: 'start' });
  } else if (anchor && document.getElementById(anchor)) {
    window.scrollBy(0, document.getElementById(anchor).getBoundingClientRect().top - offset);
  }
}, (err, hasData) => {
  if (hasData) return;
  chaptersBox.innerHTML = '<p class="tl-error">We couldn’t load the timeline just now. <button type="button" class="link-button">Try again</button></p>';
  chaptersBox.querySelector('button').addEventListener('click', () => retry('timeline'));
});
