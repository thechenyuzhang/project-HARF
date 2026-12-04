// Constelação de depoimentos: cada estrela é um depoimento, ligado ao seu tema.
// Dá para arrastar estrelas e temas; clicar numa estrela empurra o céu para a esquerda
// e abre o texto à direita. Tudo vem da fonte de dados (store.js) e se redesenha quando
// chegam depoimentos novos.
import { subscribe, retry } from './store.js';
import { THEMES, SHAPES } from './shapes.js';
import { openReader, updateReader } from './reader.js';

import { formatStoryDate, storyMeta } from './public-archive.js';

const NS = 'http://www.w3.org/2000/svg';
const $ = (sel, root = document) => root.querySelector(sel);
const svgEl = (name, attrs = {}) => {
  const el = document.createElementNS(NS, name);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  return el;
};

const sky = $('#sky');
const stage = $('.constellation__stage');
const panel = $('.testimony');
const status = $('.constellation__status');
const counts = $('.theme-counts');
const form = $('.star-search');
const track = $('.featured__track');


if (sky && stage && panel && form) {
  const state = { q: '', country: '', age: '', role: '', theme: null, selected: null };
  const narrow = window.matchMedia('(max-width: 820px)');
  let themes = [];
  let testimonies = [];
  let byId = new Map();
  let loaded = false;

  // Posição de cada tema, seguindo o esboço: três em cima, dois no meio, quatro espalhados embaixo.
  const LAYOUTS = {
    wide: {
      w: 1200, h: 760, font: 30, star: 12,
      at: [[190, 170], [600, 160], [1000, 175], [395, 400], [800, 395], [1090, 520], [170, 620], [590, 640], [900, 665]],
    },
    narrow: {
      w: 600, h: 1640, font: 32, star: 14,
      at: [[160, 175], [440, 290], [160, 500], [440, 640], [160, 850], [440, 990], [160, 1200], [440, 1330], [300, 1535]],
    },
  };

  const rng = (seed) => () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  const matches = (t) => {
    const q = state.q.trim().toLowerCase();
    return (
      (!q || [t.title, t.text, ...(t.body || []), t.role, t.country, t.credit, ...t.themes].join(' ').toLowerCase().includes(q)) &&
      (!state.country || t.country === state.country) &&
      (!state.age || t.age === state.age) &&
      (!state.role || t.role === state.role)
    );
  };

  const starEls = new Map();

  // --- Constelações com física ---------------------------------------------------------------
  // Cada tema é uma figura feita de estrelas ligadas por linhas, como uma constelação de verdade.
  // As estrelas amarelas são depoimentos; as brancas pequenas só completam o desenho. Quando um
  // tema tem mais depoimentos que pontas na figura, os novos entram ao longo das linhas.
  // Tudo pode ser arrastado: as linhas esticam como molas e a figura volta ao lugar ao soltar.
  let L = LAYOUTS.wide;
  let nodes = [];
  let edges = [];
  let springs = [];
  let running = false;
  let drag = null;
  let redrawLater = false;

  function tick() {
    for (const n of nodes) {
      n.vx += (n.hx - n.x) * 0.055;
      n.vy += (n.hy - n.y) * 0.055;
    }
    for (const e of springs) {
      const dx = e.b.x - e.a.x;
      const dy = e.b.y - e.a.y;
      const d = Math.hypot(dx, dy) || 1;
      const f = (d - e.rest) * 0.09;
      const fx = (dx / d) * f;
      const fy = (dy / d) * f;
      e.a.vx += fx; e.a.vy += fy; e.b.vx -= fx; e.b.vy -= fy;
    }
    let energy = 0;
    for (const n of nodes) {
      if (drag && drag.node === n) { n.vx = 0; n.vy = 0; continue; }
      n.vx *= 0.8; n.vy *= 0.8;
      n.x += n.vx; n.y += n.vy;
      energy += n.vx * n.vx + n.vy * n.vy;
    }
    return energy;
  }

  function paint() {
    for (const n of nodes) n.el.setAttribute('transform', `translate(${n.x.toFixed(1)} ${n.y.toFixed(1)})`);
    for (const e of edges) {
      // linha levemente curva, como traçada à mão; a curvatura acompanha o comprimento
      const dx = e.b.x - e.a.x;
      const dy = e.b.y - e.a.y;
      const mx = (e.a.x + e.b.x) / 2 - dy * e.bend;
      const my = (e.a.y + e.b.y) / 2 + dx * e.bend;
      e.el.setAttribute('d', `M${e.a.x.toFixed(1)} ${e.a.y.toFixed(1)} Q${mx.toFixed(1)} ${my.toFixed(1)} ${e.b.x.toFixed(1)} ${e.b.y.toFixed(1)}`);
    }
  }

  function run() {
    if (running) return;
    running = true;
    const step = () => {
      const energy = tick();
      paint();
      if (drag || energy > 0.02) requestAnimationFrame(step);
      else running = false;
    };
    requestAnimationFrame(step);
  }

  const starNode = (t, theme) => {
    const el = svgEl('g', {
      class: 'sky__star', tabindex: '0', role: 'button', 'data-id': t.id,
      'aria-label': `Read ${t.title || `${theme} testimony`}${t.credit ? ` by ${t.credit}` : ''}`,
    });
    el.append(
      svgEl('circle', { class: 'sky__hit', r: L.star * 1.5 }),
      svgEl('circle', { class: 'sky__ring', r: L.star * 1.2 }),
      svgEl('circle', { class: 'sky__shape', r: (L.star * 0.56).toFixed(1) }),
    );
    starEls.set(t.id, el);
    return el;
  };

  function drawSky() {
    if (drag) { redrawLater = true; return; }
    L = narrow.matches ? LAYOUTS.narrow : LAYOUTS.wide;
    const extraRows = Math.max(0, Math.ceil((themes.length - L.at.length) / 2));
    sky.setAttribute('viewBox', `0 0 ${L.w} ${L.h + extraRows * 265}`);
    sky.replaceChildren();
    starEls.clear();
    nodes = [];
    edges = [];
    springs = [];
    const R = L.star * 5.6;

    const defs = svgEl('defs');
    defs.innerHTML = `
      <filter id="sky-pencil" x="-8%" y="-8%" width="116%" height="116%" color-interpolation-filters="sRGB">
        <feTurbulence type="fractalNoise" baseFrequency="0.028" numOctaves="2" seed="7" result="wobble" />
        <feDisplacementMap in="SourceGraphic" in2="wobble" scale="3.4" xChannelSelector="R" yChannelSelector="G" result="moved" />
        <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="2" result="grain" />
        <feColorMatrix in="grain" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -1.7 1.6" result="holes" />
        <feComposite in="moved" in2="holes" operator="in" />
      </filter>`;
    sky.append(defs);

    themes.forEach((theme, ti) => {
      const extraIndex = ti - L.at.length;
      const [cx, cy] = L.at[ti] || [L.w * (extraIndex % 2 ? 0.72 : 0.28), L.h + 130 + 265 * Math.floor(extraIndex / 2)];
      const all = testimonies.filter((t) => t.theme === theme);
      const items = all;
      const shape = Object.hasOwn(SHAPES, theme) ? SHAPES[theme] : { p: [[0, -1], [1, 0], [0, 1], [-1, 0]], e: [[0, 1], [1, 2], [2, 3], [3, 0]] };
      const g = svgEl('g', { class: 'sky__theme', 'data-theme': theme, filter: 'url(#sky-pencil)', style: `--i: ${ti}` });
      const bendOf = rng(101 + ti * 13);
      const lines = svgEl('g', { class: 'sky__lines' });
      g.append(lines);

      // as pontas da figura recebem os primeiros depoimentos, espalhados pelo desenho
      const P = shape.p.length;
      const onVertex = items.slice(0, P);
      const taken = new Map();
      onVertex.forEach((t, i) => {
        let k = Math.round((i + 0.5) * P / onVertex.length - 0.5) % P;
        while (taken.has(k)) k = (k + 1) % P;
        taken.set(k, t);
      });

      const verts = shape.p.map(([ux, uy], k) => {
        const x = cx + ux * R;
        const y = cy + uy * R;
        const t = taken.get(k);
        let el;
        if (t) {
          el = starNode(t, theme);
        } else {
          el = svgEl('g', { class: 'sky__minor', 'aria-hidden': 'true' });
          el.append(
            svgEl('circle', { class: 'sky__hit', r: L.star * 1.1 }),
            svgEl('circle', { class: 'sky__dot', r: (L.star * 0.26).toFixed(1) }),
          );
        }
        const node = { theme, x, y, hx: x, hy: y, vx: 0, vy: 0, el };
        el.node = node;
        nodes.push(node);
        return node;
      });

      shape.e.forEach(([a, b]) => {
        const el = svgEl('path', { class: 'sky__line', pathLength: '1' });
        lines.append(el);
        const edge = { a: verts[a], b: verts[b], el, bend: (bendOf() - 0.5) * 0.14, rest: Math.hypot(verts[a].x - verts[b].x, verts[a].y - verts[b].y) };
        edges.push(edge);
        springs.push(edge);
      });

      // depoimentos além das pontas: entram ao longo das linhas, divididas por igual
      const extra = items.slice(P);
      const perEdge = shape.e.map(() => []);
      extra.forEach((t, i) => perEdge[i % shape.e.length].push(t));
      const members = [...verts];
      perEdge.forEach((list, ei) => {
        const [a, b] = shape.e[ei];
        list.forEach((t, k) => {
          const f = (k + 1) / (list.length + 1);
          const x = verts[a].x + (verts[b].x - verts[a].x) * f;
          const y = verts[a].y + (verts[b].y - verts[a].y) * f;
          const el = starNode(t, theme);
          const node = { theme, x, y, hx: x, hy: y, vx: 0, vy: 0, el };
          el.node = node;
          nodes.push(node);
          members.push(node);
          springs.push({ a: verts[a], b: node, rest: Math.hypot(node.x - verts[a].x, node.y - verts[a].y) });
          springs.push({ a: node, b: verts[b], rest: Math.hypot(verts[b].x - node.x, verts[b].y - node.y) });
        });
      });
      members.forEach((m) => g.append(m.el));

      // nome do tema acima da figura; arrastar o nome leva a constelação inteira
      const hubEl = svgEl('g', { class: 'sky__hub' });
      const label = svgEl('text', { class: 'sky__label', 'text-anchor': 'middle', 'font-size': L.font });
      label.textContent = theme;
      const count = svgEl('text', { class: 'sky__count', y: L.font * 0.72, 'text-anchor': 'middle', 'font-size': L.font * 0.5 });
      count.textContent = all.length;
      hubEl.append(label, count);
      const ly = cy - R - L.font * 1.25;
      const hub = { theme, label: true, members, x: cx, y: ly, hx: cx, hy: ly, vx: 0, vy: 0, el: hubEl };
      hubEl.node = hub;
      nodes.push(hub);
      g.append(hubEl);
      sky.append(g);
    });

    paint();
    refresh();
  }

  // arrastar: o nó segue o ponteiro e os vizinhos reagem; clique sem arrastar abre o depoimento
  const toSky = (e) => {
    const m = sky.getScreenCTM();
    return m ? new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse()) : { x: 0, y: 0 };
  };

  sky.addEventListener('pointerdown', (e) => {
    const el = e.target.closest('.sky__star, .sky__minor, .sky__hub');
    if (!el || !el.node || e.button > 0) return;
    const p = toSky(e);
    drag = { node: el.node, el, dx: el.node.x - p.x, dy: el.node.y - p.y, sx: e.clientX, sy: e.clientY, moved: false };
    try { sky.setPointerCapture(e.pointerId); } catch { /* ponteiro sintético ou já solto */ }
    sky.classList.add('is-dragging');
    run();
  });

  sky.addEventListener('pointermove', (e) => {
    if (!drag) return;
    if (Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) > 5) drag.moved = true;
    if (!drag.moved) return;
    e.preventDefault();
    const p = toSky(e);
    const n = drag.node;
    const nx = Math.max(14, Math.min(L.w - 14, p.x + drag.dx));
    const ny = Math.max(14, Math.min(L.h - 14, p.y + drag.dy));
    if (n.label) {
      // o nome leva a figura junto: as estrelas vêm atrás, puxadas pelas molas
      const mx = nx - n.x;
      const my = ny - n.y;
      n.hx = nx; n.hy = ny;
      for (const m of n.members) { m.hx += mx; m.hy += my; }
    }
    n.x = nx; n.y = ny;
  });

  const endDrag = (e) => {
    if (!drag) return;
    const { el, moved } = drag;
    drag = null;
    sky.classList.remove('is-dragging');
    if (sky.hasPointerCapture(e.pointerId)) sky.releasePointerCapture(e.pointerId);
    if (redrawLater) { redrawLater = false; drawSky(); } else run();
    if (!moved && e.type === 'pointerup' && el.classList.contains('sky__star') && !el.classList.contains('is-dim')) open(el.dataset.id);
  };
  sky.addEventListener('pointerup', endDrag);
  sky.addEventListener('pointercancel', endDrag);

  // passar o ponteiro acende o tema e apaga o resto
  sky.addEventListener('pointerover', (e) => {
    const g = e.target.closest('.sky__theme');
    sky.querySelectorAll('.sky__theme.is-hover').forEach((x) => x !== g && x.classList.remove('is-hover'));
    if (g) g.classList.add('is-hover');
    sky.classList.toggle('has-hover', Boolean(g));
  });
  sky.addEventListener('pointerleave', () => {
    if (drag) return;
    sky.querySelectorAll('.sky__theme.is-hover').forEach((x) => x.classList.remove('is-hover'));
    sky.classList.remove('has-hover');
  });

  function refresh() {
    if (!loaded) return;
    let shown = 0;
    const perTheme = Object.fromEntries(themes.map((t) => [t, 0]));
    for (const t of testimonies) {
      const ok = matches(t) && (!state.theme || state.theme === t.theme);
      if (matches(t)) perTheme[t.theme]++;
      if (ok) shown++;
      const el = starEls.get(t.id);
      if (!el) continue;
      const dim = !ok || (state.theme && state.theme !== t.theme);
      el.classList.toggle('is-dim', Boolean(dim));
      el.classList.toggle('is-selected', state.selected === t.id);
      el.setAttribute('tabindex', ok ? '0' : '-1');
      el.setAttribute('aria-hidden', ok ? 'false' : 'true');
    }
    sky.querySelectorAll('.sky__theme').forEach((g) => {
      const th = g.getAttribute('data-theme');
      g.classList.toggle('is-dim', perTheme[th] === 0 || Boolean(state.theme && state.theme !== th));
    });

    const filtered = state.q || state.country || state.age || state.role || state.theme;
    status.replaceChildren();
    if (testimonies.length === 0) {
      status.textContent = 'No testimonies yet. The first stars appear when reviewed stories are published.';
    } else if (shown === 0) {
      status.append('No testimonies match these filters. ');
      const clear = Object.assign(document.createElement('button'), { type: 'button', className: 'link-button', textContent: 'Clear filters' });
      clear.addEventListener('click', () => { form.reset(); state.theme = null; readForm(); });
      status.append(clear);
    } else {
      status.textContent = filtered
        ? `Showing ${shown} of ${testimonies.length} testimonies.`
        : `${testimonies.length} testimonies. Select a star to read one.`;
    }

    const max = Math.max(1, ...Object.values(perTheme));
    counts.replaceChildren(...themes.map((theme) => {
      const n = perTheme[theme];
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'theme-count';
      b.setAttribute('aria-pressed', String(state.theme === theme));
      b.style.setProperty('--d', `${Math.round(34 + 30 * Math.sqrt(n / max))}px`);
      b.append(
        Object.assign(document.createElement('span'), { className: 'theme-count__bubble', textContent: String(n) }),
        Object.assign(document.createElement('span'), { className: 'theme-count__name', textContent: theme }),
      );
      b.addEventListener('click', () => { state.theme = state.theme === theme ? null : theme; refresh(); });
      return b;
    }));
  }

  function open(id, { focus = true } = {}) {
    const t = byId.get(id);
    if (!t) return;
    state.selected = id;
    const pool = testimonies.filter((x) => x.theme === t.theme && matches(x));
    $('.testimony__theme span', panel).textContent = t.theme;
    $('.testimony__title', panel).textContent = t.title;
    $('.testimony__text', panel).textContent = t.text;
    $('.testimony__role', panel).textContent = [t.credit, t.role].filter(Boolean).join(' · ');
    $('.testimony__where', panel).textContent = [t.age, t.country, formatStoryDate(t)].filter(Boolean).join(', ');
    $('.testimony__next', panel).textContent = `Next in ${t.theme}`;
    $('.testimony__read', panel).hidden = !t.body && !t.reflections.length;
    $('.testimony__next', panel).hidden = pool.length < 2;
    $('.testimony__pos', panel).textContent = pool.length > 1 ? `${pool.findIndex((x) => x.id === t.id) + 1} of ${pool.length}` : '';
    panel.removeAttribute('inert');
    stage.classList.add('is-open');
    refresh();
    if (focus) panel.focus({ preventScroll: !narrow.matches });
    if (focus && narrow.matches) panel.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }

  function close() {
    const last = starEls.get(state.selected);
    state.selected = null;
    stage.classList.remove('is-open');
    panel.setAttribute('inert', '');
    refresh();
    last?.focus({ preventScroll: true });
  }

  function next() {
    const cur = byId.get(state.selected);
    if (!cur) return;
    const pool = testimonies.filter((t) => t.theme === cur.theme && matches(t));
    if (pool.length === 0) return;
    const i = pool.findIndex((t) => t.id === cur.id);
    open(pool[(i + 1) % pool.length].id, { focus: false });
  }

  function readForm() {
    const data = new FormData(form);
    state.q = String(data.get('q') || '');
    state.country = String(data.get('country') || '');
    state.age = String(data.get('age') || '');
    state.role = String(data.get('role') || '');
    refresh();
  }

  // filtros: as opções vêm dos próprios dados e se atualizam quando chega gente nova
  const fill = (name, values) => {
    const sel = form.elements[name];
    const keep = sel.value;
    sel.replaceChildren(sel.options[0], ...values.map((v) => new Option(v, v)));
    sel.value = values.includes(keep) ? keep : '';
  };

  form.addEventListener('input', readForm);
  form.addEventListener('submit', (e) => e.preventDefault());

  sky.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    const star = e.target.closest('.sky__star');
    if (star) { e.preventDefault(); open(star.dataset.id); }
  });
  $('.testimony__close', panel).addEventListener('click', close);
  $('.testimony__next', panel).addEventListener('click', next);
  $('.testimony__read', panel).addEventListener('click', () => openReader(byId.get(state.selected)));
  panel.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });
  narrow.addEventListener('change', drawSky);

  // A constelação se desenha quando entra na tela: as linhas são traçadas, depois os pontos e os nomes.
  // Só na primeira vez: quem volta de outra página do site e já viu o desenho encontra o céu pronto
  // (abrir o site de novo ou recarregar a página mostra o desenho outra vez).
  const SKY_SEEN = 'harf:sky-drawn';
  const store = (fn) => { try { return fn(window.sessionStorage); } catch { return null; } };
  const returning = document.documentElement.classList.contains('is-return');
  const alreadyDrawn = returning && store((s) => s.getItem(SKY_SEEN)) === '1';
  if (!alreadyDrawn && !window.matchMedia('(prefers-reduced-motion: reduce)').matches && 'IntersectionObserver' in window) {
    sky.classList.add('sky-draw');
    const seen = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      sky.classList.add('is-drawn');
      store((s) => s.setItem(SKY_SEEN, '1'));
      seen.disconnect();
    }, { threshold: 0.25 });
    seen.observe(sky);
  }

  // Links diretos: /#theme=Trust acende um tema; /#star=t12 abre um depoimento
  const fromHash = () => {
    const m = window.location.hash.match(/^#(theme|star|read)=(.+)$/);
    if (!m) return null;
    try { return { kind: m[1], value: decodeURIComponent(m[2]) }; } catch { return null; }
  };
  const applyHash = () => {
    const h = fromHash();
    if (!h || !loaded) return;
    if (h.kind === 'theme' && themes.includes(h.value)) {
      form.reset();
      readForm();
      state.theme = h.value;
      refresh();
    } else if (h.kind === 'read' && byId.has(h.value)) {
      openReader(byId.get(h.value));
    } else if (h.kind === 'star' && byId.has(h.value)) {
      form.reset();
      state.theme = null;
      readForm();
      open(h.value, { focus: false });
    } else {
      return;
    }
    $('#constellation').scrollIntoView({ block: 'start' });
  };
  window.addEventListener('hashchange', applyHash);
  // as fontes e o fundo podem mudar a altura da página depois do carregamento: alinha de novo
  window.addEventListener('load', () => { if (fromHash()) $('#constellation').scrollIntoView({ block: 'start' }); });

  // Destaques: fileira com rolagem lateral
  function drawFeatured() {
    if (!track) return;
    const left = track.scrollLeft;
    const cards = testimonies.filter((x) => x.featured).map((t) => {
      const card = document.createElement('article');
      card.className = 'featured__card';
      // folha de papel: fita adesiva no topo (o papel em si é CSS)
      const tape = Object.assign(document.createElement('span'), { className: 'featured__tape' });
      tape.setAttribute('aria-hidden', 'true');
      const theme = Object.assign(document.createElement('p'), { className: 'featured__theme', textContent: t.theme });
      const quote = Object.assign(document.createElement('blockquote'), { textContent: t.text });
      const meta = Object.assign(document.createElement('p'), { className: 'featured__meta', textContent: [t.credit, storyMeta(t)].filter(Boolean).join(' · ') });
      const parts = [tape, theme];
      if (t.title) parts.push(Object.assign(document.createElement('h3'), { textContent: t.title }));
      parts.push(quote, meta);
      if (t.body || t.reflections.length) {
        const more = Object.assign(document.createElement('button'), { type: 'button', className: 'link-button', textContent: 'Read the full testimony' });
        more.addEventListener('click', () => openReader(t));
        parts.push(more);
      }
      const btn = Object.assign(document.createElement('button'), { type: 'button', className: 'link-button featured__find', textContent: 'Find its star' });
      btn.addEventListener('click', () => {
        form.reset();
        state.theme = null;
        readForm();
        $('#constellation').scrollIntoView({ behavior: 'smooth', block: 'start' });
        open(t.id);
      });
      parts.push(btn);
      const box = $('#ink-box-template').content.cloneNode(true); // moldura à mão por cima do papel
      card.append(box, ...parts);
      return card;
    });
    track.closest('.featured').hidden = !cards.length;
    track.replaceChildren(...cards);
    track.scrollLeft = left;
  }

  // --- dados: primeira carga e cada atualização ------------------------------------------------
  subscribe('archive', (data) => {
    const first = !loaded;
    loaded = true;
    testimonies = data.testimonies;
    updateReader(testimonies);
    const present = new Set(testimonies.map(t => t.theme));
    themes = [...THEMES.filter(theme => present.has(theme)), ...[...present].filter(theme => !THEMES.includes(theme)).sort()];
    if (!present.has(state.theme)) state.theme = null;
    stage.hidden = !testimonies.length;
    counts.previousElementSibling.hidden = !testimonies.length;
    byId = new Map(testimonies.map((t) => [t.id, t]));
    fill('country', [...new Set(testimonies.map((t) => t.country).filter(Boolean))].sort());
    // faixas de idade como vêm nos dados, em ordem ("18–24" antes de "25–34"; "65+" por último)
    fill('age', [...new Set(testimonies.map((t) => t.age).filter(Boolean))].sort((a, b) => parseInt(a, 10) - parseInt(b, 10) || a.localeCompare(b)));
    fill('role', [...new Set(testimonies.map((t) => t.role).filter(Boolean))].sort());
    if (state.selected && !byId.has(state.selected)) close();
    drawSky();
    drawFeatured();
    if (state.selected) open(state.selected, { focus: false });
    if (first) applyHash();
  }, (err, hasData) => {
    if (hasData) return; // continua mostrando o que já tinha; tenta de novo na próxima checagem
    status.replaceChildren('We couldn’t load the testimonies just now. ');
    const again = Object.assign(document.createElement('button'), { type: 'button', className: 'link-button', textContent: 'Try again' });
    again.addEventListener('click', () => retry('archive'));
    status.append(again);
  });
}
