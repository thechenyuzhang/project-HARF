// Cabeçalho: no topo aparece inteiro; ao rolar, o logo grande sobe e sai,
// e só a linha de navegação fica presa, com um logo pequeno à esquerda.
const header = document.querySelector('.site-header');
const nav = header?.querySelector('.site-nav');

if (header && nav) {
  let brandHeight = 0;

  const measure = () => {
    brandHeight = Math.round(nav.getBoundingClientRect().top - header.getBoundingClientRect().top);
    header.style.setProperty('--brand-h', `${brandHeight}px`);
    // altura da barra que fica presa no topo: seções do tamanho da tela descontam essa altura
    document.documentElement.style.setProperty('--bar-h', `${Math.round(nav.getBoundingClientRect().height)}px`);
    update();
  };

  const update = () => {
    header.classList.toggle('is-stuck', window.scrollY >= brandHeight - 1 && brandHeight > 0);
  };

  measure();
  window.addEventListener('resize', measure);
  window.addEventListener('load', measure);
  window.addEventListener('scroll', update, { passive: true });
}

// ano do rodapé: sempre o atual, sem precisar editar a página a cada ano
const year = document.querySelector('.site-footer__year');
if (year) year.textContent = String(new Date().getFullYear());
