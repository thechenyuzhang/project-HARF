// Palavras dos depoimentos: contagem e desenho da nuvem.
//
// A contagem é por pessoa (quantos depoimentos usam a palavra), não por repetição, e uma palavra
// só aparece quando um número mínimo de pessoas a usou. Quando o servidor manda a contagem pronta
// (feita em todos os textos recebidos, inclusive os não publicados), o site usa a dele.

export const MIN_PEOPLE = 2;

const STOP = new Set(`a about above after again against all almost also always am among an and another any anything are
around as at away back be because been before being below between both but by can cannot could did do does doing done
down during each either else enough even ever every few for from further get gets getting got had has have having he
her here hers herself him himself his how however i if in into is it its itself just know last less like made make makes
many may me might mine more most much must my myself never new next no nor not nothing now of off often on once one only
or other others our ours ourselves out over own same say says said see seem seems she should since so some something
still such than that the their theirs them themselves then there these they thing things this those though through to too
under until up upon us use used using very was way we well were what when where whether which while who whom whose why
will with within without would yet you your yours yourself yourselves ai im ive id dont didnt doesnt isnt wasnt cant
couldnt wont its it’s i’m don’t didn’t doesn’t can’t won’t i’ve i’d day days time year years week weeks month months
first two three four five hundred really asked ask asks told tell tells went go goes going gone gave give gives
given took take takes taken came come comes coming called call calls find finds found felt feel feels feeling think
thinks thought second part parts none nobody anyone someone everyone everything anything longer long wrong right better
best good bad badly already including include decide decided check checked explained explain drafted faster fast slow
slower kept keep keeps started start starts stopped stop stops put puts let lets says tried try tries wanted want wants
need needs needed instead almost quite rather sure maybe perhaps whole half old older little lot lots kind sort since
ago yesterday today tomorrow around across along behind beside onto toward towards ones six seven eight nine ten twenty
fifty twice true minute minutes hour hours sounded sound sounds`.split(/\s+/));

const tokens = (text) => (text.toLowerCase().match(/[a-zà-öø-ÿ][a-zà-öø-ÿ’'-]*/g) || [])
  .map((w) => w.replace(/[’']s$/, '').replace(/[’'-]+$/, ''))
  .filter((w) => w.length > 2 && !STOP.has(w) && !STOP.has(w.replace(/[’']/g, '')));

export function countWords(testimonies, min = MIN_PEOPLE) {
  const people = new Map(); // palavra -> quais depoimentos a usam
  testimonies.forEach((t, i) => {
    for (const w of new Set(tokens([t.text, ...(t.body || [])].join(' ')))) {
      if (!people.has(w)) people.set(w, new Set());
      people.get(w).add(i);
    }
  });
  // plural e singular contam como a mesma palavra ("question" e "questions")
  for (const [w, who] of [...people]) {
    const one = w.endsWith('ies') ? `${w.slice(0, -3)}y` : w.endsWith('s') && !w.endsWith('ss') ? w.slice(0, -1) : null;
    if (one && people.has(one)) {
      for (const i of who) people.get(one).add(i);
      people.delete(w);
    }
  }
  return [...people]
    .map(([word, who]) => ({ word, count: who.size }))
    .filter((w) => w.count >= min)
    .sort((a, b) => b.count - a.count || a.word.localeCompare(b.word));
}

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
