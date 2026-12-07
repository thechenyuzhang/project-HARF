// Fundo do Observatório, em pontilhado (dither). Segue o efeito de referência: uma imagem de origem
// é amostrada numa grade de células, cada célula acende conforme um limiar ordenado, com tinta
// quente, brilho (bloom), vinheta e pulsação. A imagem de origem é pintada aqui mesmo: riscos
// líquidos girando em volta de um clarão.
const section = document.querySelector('.observatory');
const canvas = document.querySelector('.observatory__dither');

if (section && canvas) {
  const ctx = canvas.getContext('2d');
  const CELL = 7;
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  let lit = [];
  let width = 0;
  let height = 0;
  let visible = true;
  let last = 0;

  const rng = (seed) => () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  function build() {
    const intro = section.querySelector('.observatory__intro');
    const next = section.querySelector('.constellation');
    width = section.clientWidth;
    height = section.clientHeight;
    const calmFrom = next ? next.offsetTop - 230 : height; // daqui para baixo fica o céu das constelações
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.style.height = `${height}px`;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // miolo escuro atrás do texto, para ele continuar legível
    const cx = width / 2;
    const cy = intro ? intro.offsetTop + intro.offsetHeight * 0.45 : height * 0.4;
    const holeX = Math.min(width * 0.46, 400);
    const holeY = intro ? intro.offsetHeight * 0.58 : 240;

    // 1. A "foto" de origem: manchas e riscos líquidos girando em volta de um clarão,
    //    pintados em branco sobre preto num canvas pequeno fora da tela.
    const cols = Math.ceil(width / CELL);
    const rows = Math.ceil(height / CELL);
    const S = 3; // pixels de origem por célula
    const off = document.createElement('canvas');
    off.width = cols * S;
    off.height = rows * S;
    const o = off.getContext('2d', { willReadFrequently: true });
    o.fillStyle = '#000';
    o.fillRect(0, 0, off.width, off.height);
    o.scale(S / CELL, S / CELL);

    const r = rng(20261126);
    const sx = Math.min(width - 120, cx + holeX + 130); // centro do redemoinho, à direita do texto
    const sy = cy + holeY * 0.35;
    const reach = Math.hypot(Math.max(sx, width - sx), Math.max(sy, height - sy)) * 0.95;
    const tilt = -0.42;
    const place = (theta, rho) => {
      const ex = Math.cos(theta) * rho;
      const ey = Math.sin(theta) * rho * 0.62;
      return [sx + ex * Math.cos(tilt) - ey * Math.sin(tilt), sy + ex * Math.sin(tilt) + ey * Math.cos(tilt)];
    };

    // névoa: áreas largas e fracas, que viram o pontilhado ralo em volta dos riscos
    for (let i = 0; i < Math.round(16 * Math.max(1, height / 800)); i++) {
      const [hx, hy] = place(r() * Math.PI * 2, reach * (0.08 + r() * 0.75));
      const rad = 90 + r() * 260;
      const g = o.createRadialGradient(hx, hy, 0, hx, hy, rad);
      g.addColorStop(0, `rgba(255,255,255,${0.1 + r() * 0.16})`);
      g.addColorStop(1, 'rgba(255,255,255,0)');
      o.fillStyle = g;
      o.fillRect(hx - rad, hy - rad, rad * 2, rad * 2);
    }

    // riscos: lentes afinadas nas pontas, tangentes ao redemoinho, com um halo mais largo
    const lens = (x, y, dir, len, thick, bend, alpha) => {
      const ax = x - Math.cos(dir) * len / 2;
      const ay = y - Math.sin(dir) * len / 2;
      const bx = x + Math.cos(dir) * len / 2;
      const by = y + Math.sin(dir) * len / 2;
      const nx = -Math.sin(dir);
      const ny = Math.cos(dir);
      o.fillStyle = `rgba(255,255,255,${alpha})`;
      o.beginPath();
      o.moveTo(ax, ay);
      o.quadraticCurveTo(x + nx * (bend + thick), y + ny * (bend + thick), bx, by);
      o.quadraticCurveTo(x + nx * (bend - thick), y + ny * (bend - thick), ax, ay);
      o.fill();
    };
    const count = Math.round((110 + width / 6) * Math.max(1, height / 1250));
    for (let i = 0; i < count; i++) {
      const theta = r() * Math.PI * 2;
      const rho = reach * (0.06 + Math.pow(r(), 1.35) * 0.94);
      const [x, y] = place(theta, rho);
      const dir = theta + Math.PI / 2 + tilt + (r() - 0.5) * 0.9;
      const len = 22 + Math.pow(r(), 2) * 190;
      const thick = 3.6 + Math.pow(r(), 2.2) * 15;
      const bend = (r() - 0.5) * len * 0.45;
      const alpha = 0.78 + r() * 0.22;
      lens(x, y, dir, len * 1.25, thick * 2.6, bend, alpha * 0.2);
      lens(x, y, dir, len, thick, bend, alpha);
    }

    // o clarão: um feixe de lascas largas e cheias perto do centro do redemoinho
    const glow = o.createRadialGradient(sx, sy, 0, sx, sy, 190);
    glow.addColorStop(0, 'rgba(255,255,255,0.42)');
    glow.addColorStop(1, 'rgba(255,255,255,0)');
    o.fillStyle = glow;
    o.fillRect(sx - 190, sy - 190, 380, 380);
    for (let k = 0; k < 9; k++) {
      const a = r() * Math.PI * 2;
      const d = r() * 54;
      lens(sx + Math.cos(a) * d * 1.3, sy + Math.sin(a) * d, tilt + 1.2 + (r() - 0.5) * 1.5, 50 + r() * 80, 9 + r() * 14, (r() - 0.5) * 36, 1);
    }

    // 2. Amostra a luminância média de cada célula
    const data = o.getImageData(0, 0, off.width, off.height).data;
    lit = [];
    for (let j = 0; j < rows; j++) {
      for (let i = 0; i < cols; i++) {
        let sum = 0;
        for (let v = 0; v < S; v++) for (let u = 0; u < S; u++) sum += data[((j * S + v) * off.width + i * S + u) * 4];
        let lum = sum / (S * S * 255);
        if (lum < 0.03) continue;
        const x = i * CELL + CELL / 2;
        const y = j * CELL + CELL / 2;
        const hole = Math.hypot((x - cx) / holeX, (y - cy) / holeY);
        if (hole < 0.8) continue;
        // atrás das constelações o desenho continua, só que bem mais fraco
        const calm = 1 - 0.76 * Math.min(1, Math.max(0, (y - calmFrom) / 200));
        lum *= Math.min(1, (hole - 0.8) / 0.45) * Math.min(1, (height - y) / 200) * calm;
        if (lum < 0.03) continue;
        lit.push({ x, y, lum, t: BAYER[(j % 4) * 4 + (i % 4)], phase: Math.sin(x * 0.011) * 2.2 + Math.cos(y * 0.014) * 2.2 });
      }
    }
    draw(performance.now());
  }

  function draw(now) {
    const time = now / 1000;
    ctx.clearRect(0, 0, width, height);
    // 3. Pontilhado: cada célula acende se a luminância passa do limiar ordenado dela
    const on = [];
    for (const c of lit) {
      const pulse = reduce.matches ? 1 : 0.64 + 0.36 * Math.sin(time * 1.5 + c.phase);
      const v = Math.min(1, c.lum * 1.7 * pulse);
      if (v > c.t * 0.82) on.push([c, v]);
    }
    // bloom: halo ferrugem somado por baixo dos pontos fortes
    ctx.globalCompositeOperation = 'lighter';
    for (const [c, v] of on) {
      if (v < 0.3) continue;
      ctx.fillStyle = `rgba(214, 84, 44, ${0.05 + v * 0.13})`;
      ctx.beginPath();
      ctx.arc(c.x, c.y, 3 + v * 7, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalCompositeOperation = 'source-over';
    for (const [c, v] of on) {
      const k = Math.pow(v, 1.15);
      ctx.fillStyle = `rgba(${Math.round(196 + 59 * k)}, ${Math.round(78 + 162 * k)}, ${Math.round(48 + 184 * k)}, ${0.5 + v * 0.5})`;
      ctx.beginPath();
      ctx.arc(c.x, c.y, 0.9 + v * 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function loop(now) {
    if (visible && !reduce.matches && now - last > 80) { // ~12 quadros por segundo
      last = now;
      draw(now);
    }
    requestAnimationFrame(loop);
  }

  let timer;
  new ResizeObserver(() => { clearTimeout(timer); timer = setTimeout(build, 120); }).observe(section);
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; }).observe(canvas);
  build();
  requestAnimationFrame(loop);
}
