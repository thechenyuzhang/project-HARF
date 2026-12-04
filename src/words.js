// --- nuvem: palavras arrumadas dentro de um círculo ---------------------------------------------
// Cada palavra sai do centro numa espiral e para no primeiro lugar livre que caiba inteiro dentro
// do círculo. O raio começa pela área que as palavras ocupam e aumenta até todas caberem: quanto
// mais palavras, maior o círculo. Mesmo conjunto de palavras, mesmo desenho.
const hashOf = (s) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
const CELL = 48;

function pack(boxes, r) {
  const placed = [];
  const grid = new Map(); // grade de células para achar vizinhos rápido
  const cells = (b, g) => {
    const out = [];
    for (let i = Math.floor((b.x - g) / CELL); i <= Math.floor((b.x + b.w + g) / CELL); i++) {
      for (let j = Math.floor((b.y - g) / CELL); j <= Math.floor((b.y + b.h + g) / CELL); j++) out.push(`${i},${j}`);
    }
    return out;
  };
  const hits = (b, g) => cells(b, g).some((key) => (grid.get(key) || []).some((p) => {
    const gap = Math.max(g, p.gap);
    return b.x < p.x + p.w + gap && b.x + b.w + gap > p.x && b.y < p.y + p.h + gap * 0.6 && b.y + b.h + gap * 0.6 > p.y;
  }));
  const inside = (b) => Math.max(b.x * b.x, (b.x + b.w) ** 2) + Math.max(b.y * b.y, (b.y + b.h) ** 2) <= r * r;

  for (const [n, w] of boxes.entries()) {
    const gap = Math.max(4, w.size * 0.16); // palavras grandes pedem mais espaço em volta
    const start = n === 0 ? 0 : (hashOf(w.word) % 628) / 100; // cada palavra sai numa direção
    let spot = null;
    for (let t = 0, rr = 0; rr <= r; ) {
      const box = { x: Math.cos(start + t) * rr - w.width / 2, y: Math.sin(start + t) * rr - w.height / 2, w: w.width, h: w.height };
      if (inside(box) && !hits(box, gap)) { spot = box; break; }
      t += Math.min(0.5, 5 / Math.max(rr, 1)); // passos de uns 5px ao longo da espiral
      rr = 3 * t;
    }
    if (!spot) return null;
    const p = { ...w, ...spot, gap };
    placed.push(p);
    for (const key of cells(p, 0)) grid.set(key, [...(grid.get(key) || []), p]);
  }
  return placed;
}

/** words: [{ word, size, ... }]; measure(w) devolve { width, height } da palavra desenhada. */
export function layoutCircle(words, measure, { pad = 14 } = {}) {
  const boxes = words.map((w) => ({ ...w, ...measure(w) }));
  if (!boxes.length) return { placed: [], radius: 0 };
  const area = boxes.reduce((s, b) => s + (b.width + b.size * 0.3) * (b.height + b.size * 0.2), 0);
  let radius = Math.max(Math.sqrt(area / (Math.PI * 0.5)), Math.hypot(boxes[0].width / 2, boxes[0].height / 2) + pad);
  for (let tries = 0; tries < 24; tries++, radius *= 1.05) {
    const placed = pack(boxes, radius - pad);
    if (placed) return { placed, radius };
  }
  // muitas palavras para o espaço: mostra as que couberem, das mais usadas para as menos
  for (let k = boxes.length - 1; k > 0; k--) {
    const placed = pack(boxes.slice(0, k), radius - pad);
    if (placed) return { placed, radius };
  }
  return { placed: [], radius };
}
