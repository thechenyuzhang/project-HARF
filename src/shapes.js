// Os temas do arquivo e a figura de constelação de cada um.
// Usado pela constelação da página inicial e pelos ícones dos temas no arquivo.
// Um tema novo que chegue nos dados sem figura aqui ainda aparece (com um ícone genérico).

export const THEMES = ['Learning', 'Authorship', 'Identity', 'Creativity', 'Dependency', 'Trust', 'Work', 'Human Agency', 'Relationships'];

// Coordenadas das figuras numa caixa de -1 a 1: p são as estrelas, e as ligações entre elas.
export const SHAPES = {
  // livro aberto
  Learning: { p: [[0, -0.45], [0, 0.7], [-1, -0.75], [-1, 0.4], [1, -0.75], [1, 0.4]], e: [[0, 1], [2, 0], [3, 1], [2, 3], [4, 0], [5, 1], [4, 5]] },
  // pena de escrever
  Authorship: { p: [[-0.95, 0.95], [-0.4, 0.3], [0.1, -0.6], [0.75, -1], [0.95, -0.35], [0.4, 0.2], [0.35, -0.3]], e: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 1], [1, 6], [6, 3]] },
  // impressão digital: uma espiral
  Identity: { p: [[0.05, 0.05], [0.3, -0.25], [0, -0.55], [-0.5, -0.3], [-0.55, 0.35], [0, 0.8], [0.7, 0.5], [0.95, -0.2], [0.55, -0.9]], e: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [7, 8]] },
  // lâmpada
  Creativity: { p: [[0, -1], [-0.7, -0.6], [-0.7, 0], [-0.3, 0.45], [0.3, 0.45], [0.7, 0], [0.7, -0.6], [-0.3, 0.95], [0.3, 0.95]], e: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 0], [3, 7], [4, 8], [7, 8]] },
  // dois elos de corrente
  Dependency: { p: [[-1, 0], [-0.5, -0.5], [0.1, 0], [-0.5, 0.5], [-0.1, 0], [0.5, -0.5], [1, 0], [0.5, 0.5]], e: [[0, 1], [1, 2], [2, 3], [3, 0], [4, 5], [5, 6], [6, 7], [7, 4]] },
  // chave
  Trust: { p: [[-1, 0], [-0.6, -0.45], [-0.2, 0], [-0.6, 0.45], [0.55, 0], [1, 0], [0.55, 0.42], [1, 0.42]], e: [[0, 1], [1, 2], [2, 3], [3, 0], [2, 4], [4, 5], [4, 6], [5, 7]] },
  // martelo
  Work: { p: [[-0.8, -0.95], [0.6, -0.95], [0.6, -0.4], [-0.8, -0.4], [-0.1, -0.4], [-0.1, 0.3], [-0.1, 1]], e: [[0, 1], [1, 2], [2, 4], [4, 3], [3, 0], [4, 5], [5, 6]] },
  // pessoa com o braço levantado
  'Human Agency': { p: [[0, -0.95], [0, -0.45], [-0.8, -0.95], [0.75, -0.05], [0, 0.25], [-0.5, 1], [0.5, 1]], e: [[0, 1], [1, 2], [1, 3], [1, 4], [4, 5], [4, 6]] },
  // duas pessoas de mãos dadas
  Relationships: { p: [[-0.6, -0.9], [-0.6, -0.1], [-0.9, 0.9], [-0.3, 0.9], [0, -0.3], [0.6, -0.9], [0.6, -0.1], [0.3, 0.9], [0.9, 0.9]], e: [[0, 1], [1, 2], [1, 3], [1, 4], [4, 6], [5, 6], [6, 7], [6, 8]] },
};

// Figura genérica para um tema sem desenho próprio: uma estrelinha de quatro pontas
const FALLBACK = { p: [[0, -1], [1, 0], [0, 1], [-1, 0], [0, 0]], e: [[0, 4], [1, 4], [2, 4], [3, 4]] };

/** Ícone pequeno (24×24) com a constelação do tema, em traço da cor do texto. */
export function themeIcon(theme) {
  const s = Object.hasOwn(SHAPES, theme) ? SHAPES[theme] : FALLBACK;
  const pt = ([x, y]) => [12 + x * 9, 12 + y * 9];
  const lines = s.e.map(([a, b]) => {
    const [x1, y1] = pt(s.p[a]);
    const [x2, y2] = pt(s.p[b]);
    return `M${x1.toFixed(1)} ${y1.toFixed(1)}L${x2.toFixed(1)} ${y2.toFixed(1)}`;
  }).join('');
  const dots = s.p.map((p) => { const [x, y] = pt(p); return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="1.5"/>`; }).join('');
  return `<svg class="theme-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="${lines}"/>${dots}</svg>`;
}
