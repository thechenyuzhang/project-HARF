// Ilustrações dos capítulos da Timeline, desenhadas a pincel sobre uma mancha de cor.
// Cada capítulo nos dados escolhe uma delas pelo nome ("art": "chat", por exemplo).
// Um capítulo novo sem ilustração própria usa só a mancha com os pontinhos de constelação.

const rng = (seed) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

/** Mancha orgânica (não um quadro): pontos em volta de um centro, ligados por curvas suaves. */
export function blob(seed, cx = 200, cy = 172, r = 142, n = 9, wobble = 0.16) {
  const rnd = rng(seed);
  const pts = [...Array(n)].map((_, i) => {
    const a = (2 * Math.PI * i) / n + (rnd() - 0.5) * 0.3;
    const rr = r * (1 + (rnd() - 0.5) * 2 * wobble);
    return [cx + Math.cos(a) * rr * 1.12, cy + Math.sin(a) * rr * 0.92];
  });
  let d = '';
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n], p3 = pts[(i + 2) % n];
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    if (i === 0) d += `M${p1[0].toFixed(1)} ${p1[1].toFixed(1)} `;
    d += `C${c1[0].toFixed(1)} ${c1[1].toFixed(1)} ${c2[0].toFixed(1)} ${c2[1].toFixed(1)} ${p2[0].toFixed(1)} ${p2[1].toFixed(1)} `;
  }
  return `${d}Z`;
}

/** Pontinhos de constelação em volta do desenho: a assinatura do Harf. */
export function sparks(seed, k = 6) {
  const rnd = rng(seed);
  let out = '';
  for (let i = 0; i < k; i++) {
    const a = rnd() * 2 * Math.PI;
    const rr = 160 + rnd() * 30;
    out += `<circle cx="${(200 + Math.cos(a) * rr * 1.1).toFixed(0)}" cy="${(172 + Math.sin(a) * rr * 0.85).toFixed(0)}" r="${[2.5, 3.5, 4.5][Math.floor(rnd() * 3)]}" />`;
  }
  return out;
}

/** Uma pessoa vista de frente, cabeça e ombros, preenchida para tapar quem está atrás. */
const bust = (cx, cy, s) =>
  `<path d="M${cx - 23 * s} ${cy + 42 * s} C${cx - 23 * s} ${cy + 25 * s} ${cx - 13 * s} ${cy + 17 * s} ${cx} ${cy + 17 * s} ` +
  `C${cx + 13 * s} ${cy + 17 * s} ${cx + 23 * s} ${cy + 25 * s} ${cx + 23 * s} ${cy + 42 * s} Z" /><circle cx="${cx}" cy="${cy}" r="${11 * s}" />`;

const range = (a, b, step) => { const out = []; for (let x = a; x <= b; x += step) out.push(x); return out; };

export const ART = {
  // palavras ligadas por arcos de atenção
  attention: `
    <g class="chalk chalk--fill">${range(50, 350, 50).map((x) => `<circle cx="${x}" cy="262" r="15" />`).join('')}</g>
    <g class="ink">
      <path d="M200 246 Q125 70 50 246" /><path d="M200 246 Q150 120 100 246" /><path d="M200 246 Q175 170 150 246" />
      <path d="M200 246 Q225 170 250 246" /><path d="M200 246 Q250 120 300 246" /><path d="M200 246 Q275 70 350 246" />
      <circle cx="200" cy="262" r="21" />
    </g>`,
  // curva de escala: quanto maior o modelo, melhor, como um gráfico feito à mão
  scale: `
    <g class="chalk"><circle cx="162" cy="254" r="13" /><circle cx="242" cy="207" r="28" /><circle cx="304" cy="134" r="50" /></g>
    <g class="ink">
      <path d="M60 52 V290 H362" /><path d="M52 64 L60 50 L68 64" /><path d="M350 282 L364 290 L350 298" />
      <path d="M60 120 H68 M60 180 H68 M60 240 H68 M120 290 V282 M200 290 V282 M280 290 V282" />
      <path d="M72 272 C180 264, 262 230, 340 70" />
    </g>
    <g class="ink-fill"><circle cx="162" cy="254" r="5" /><circle cx="242" cy="207" r="6" /><circle cx="304" cy="134" r="7" /></g>`,
  // duas falas
  chat: `
    <g class="chalk chalk--soft">
      <path d="M196 182 C196 166, 206 156, 226 156 H338 C358 156, 370 168, 370 186 V236 C370 254, 358 264, 338 264 H326 L344 298 L300 264 H226 C206 264, 196 254, 196 236 Z" />
    </g>
    <g class="ink">
      <path d="M60 74 C60 52, 80 40, 110 40 H272 C302 40, 322 54, 322 80 V156 C322 182, 302 196, 272 196 H166 L114 244 L126 196 H110 C80 196, 60 182, 60 156 Z" />
    </g>
    <g class="ink-fill"><circle cx="148" cy="118" r="10" /><circle cx="192" cy="118" r="10" /><circle cx="236" cy="118" r="10" /></g>`,
  // uma onda que chega a todo mundo: uma multidão vista de frente
  everyone: `
    <g class="chalk"><circle cx="200" cy="92" r="30" /><circle cx="200" cy="92" r="62" /><circle cx="200" cy="92" r="96" /></g>
    <g class="chalk chalk--fill"><circle cx="200" cy="92" r="8" /></g>
    <g class="ink ink--solid">${[78, 139, 200, 261, 322].map((x) => bust(x, 150, 0.82)).join('')}${[108, 170, 230, 292].map((x) => bust(x, 186, 0.97)).join('')}${[72, 136, 200, 264, 328].map((x) => bust(x, 226, 1.12)).join('')}</g>`,
  // uma balança: a lei de um lado, o prêmio do outro
  rules: `
    <g class="chalk">
      <rect x="68" y="146" width="44" height="40" rx="2" /><path d="M76 158 H104 M76 167 H104 M76 176 H96" />
      <circle cx="314" cy="146" r="20" /><path d="M304 128 L296 104 M324 128 L332 104" />
    </g>
    <g class="ink">
      <circle cx="200" cy="58" r="9" /><path d="M200 67 V284" /><path d="M148 288 H252" />
      <path d="M86 116 L314 100" />
      <path d="M86 116 L56 192 M86 116 L116 192" /><path d="M46 192 Q86 226 126 192 Z" />
      <path d="M314 100 L284 172 M314 100 L344 172" /><path d="M274 172 Q314 204 354 172 Z" />
    </g>`,
  // uma lista de tarefas sendo feita sozinha: caixas marcadas e o cursor indo para a próxima
  agents: `
    <g class="chalk">
      <rect x="76" y="70" width="38" height="38" rx="6" /><rect x="76" y="140" width="38" height="38" rx="6" /><rect x="76" y="210" width="38" height="38" rx="6" />
      <path d="M134 89 H318 M134 159 H292 M134 229 H250" />
      <path class="no-draw" d="M120 120 C 170 150, 200 190, 238 236" stroke-dasharray="2 13" />
    </g>
    <g class="ink">
      <path d="M84 88 L94 99 L118 66" /><path d="M84 158 L94 169 L118 136" />
      <path d="M238 232 L238 300 L254 284 L266 310 L280 303 L268 278 L290 277 Z" />
    </g>`,
  // homem vitruviano: a pose de braços abertos em tinta, a segunda em giz, e pontos amarelos
  // onde o corpo toca o círculo e o quadrado
  harf: `
    <g transform="translate(0 14)">
      <g class="ink ink--thin"><circle cx="200" cy="158" r="132" /><path d="M90 70 H310 V290 H90 Z" /></g>
      <g class="chalk chalk--thin">
        <path d="M190 108 L110 62 C103 58, 96 61, 95 66 C94 71, 98 75, 104 78 L178 122" />
        <path d="M210 108 L290 62 C297 58, 304 61, 305 66 C306 71, 302 75, 296 78 L222 122" />
        <path d="M184 204 L156 272 L144 284 L166 286 L199 216" />
        <path d="M216 204 L244 272 L256 284 L234 286 L201 216" />
      </g>
      <g class="ink ink--figure">
        <circle cx="200" cy="86" r="15" />
        <path d="M194 101 L194 108 C186 109, 180 110, 174 110 L104 111 C96 111, 91 114, 91 118.5 C91 123, 96 126, 104 126 L176 127 C181 148, 186 164, 185 178 C184 188, 182 196, 184 204 C186 236, 188 262, 189 281 L178 290 L199 291 C199 262, 199 238, 200 214 C201 238, 201 262, 201 291 L222 290 L211 281 C212 262, 214 236, 216 204 C218 196, 216 188, 215 178 C214 164, 219 148, 224 127 L296 126 C304 126, 309 123, 309 118.5 C309 114, 304 111, 296 111 L226 110 C220 110, 214 109, 206 108 L206 101" />
      </g>
      <g class="nodes">${[[91, 118], [309, 118], [97, 68], [303, 68], [148, 283], [252, 283], [200, 291]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="6.5" />`).join('')}</g>
    </g>`,
};
