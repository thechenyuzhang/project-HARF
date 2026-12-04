// Leitura completa de um depoimento: uma folha de papel sobre a página escurecida.
// Usada pela página inicial e pelo arquivo; a folha é criada na primeira vez que é aberta.
import { monthYear } from './store.js';

const BOX = '<svg class="ink-box" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d="M-3 4 C 28 1.5, 66 5.5, 102 2" /><path d="M-1 97 C 30 99.5, 72 95, 104 98.5" /><path d="M2 -7 C 0.6 30, 3.2 68, 1.6 106" /><path class="ink-box__heavy" d="M98.4 -10 C 99.6 28, 97.2 70, 98.8 112" /></svg>';
// caminho resolvido a partir deste arquivo: funciona no Live Server, no Vite e no site publicado
const LOGO = new URL('./harf-marca copy/logos/simbolo/svg/harf-simbolo-ferrugem.svg', import.meta.url).href;
const STAR = '<svg viewBox="-12 -12 24 24" aria-hidden="true"><path d="M0 -11 L1.9 -1.9 L11 0 L1.9 1.9 L0 11 L-1.9 1.9 L-11 0 L-1.9 -1.9 Z"/></svg>';

let dialog;

function build() {
  dialog = document.createElement('dialog');
  dialog.className = 'reader';
  dialog.setAttribute('aria-labelledby', 'reader-title');
  dialog.innerHTML = `
    <article class="reader__sheet">
      <svg class="reader__frame" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        <path d="M-1.4 0.5 C 28 0.1, 66 0.9, 101.2 0.3" /><path d="M-0.8 99.5 C 30 99.9, 72 99.2, 101.6 99.7" />
        <path d="M0.6 -0.7 C 0.1 30, 1 68, 0.4 100.8" /><path class="ink-box__heavy" d="M99.4 -0.9 C 99.9 28, 99 70, 99.6 100.9" />
      </svg>
      <button type="button" class="reader__close" aria-label="Close testimony">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5.4 C 10 10, 14 14.4, 19.2 19 M19 5 C 14.4 9.6, 9.6 14.6, 5 19.2" /></svg>
      </button>
      <p class="reader__themes"></p>
      <h2 id="reader-title" class="reader__title"></h2>
      <p class="reader__meta"></p>
      <svg class="ink-rule" viewBox="0 0 1000 8" preserveAspectRatio="none" aria-hidden="true"><path d="M2 3.4 C 210 4.9, 380 2.6, 560 4.3 S 850 5.2, 998 3.6" /></svg>
      <div class="reader__body"></div>
      <p class="reader__sample">Sample text written for this prototype, not a real testimony.</p>
      <svg class="ink-rule" viewBox="0 0 1000 8" preserveAspectRatio="none" aria-hidden="true"><path d="M2 4.8 C 160 2.4, 330 3.2, 520 4.4 S 840 5.6, 998 3.2" /></svg>
      <footer class="reader__foot">
        <img src="${LOGO}" alt="" width="681" height="687" />
        <p>From the <em>Harf</em> Living Archive. Every star is a testimony.</p>
        <a class="ink-button reader__share" href="share.html">${BOX}<span>Share your story</span></a>
      </footer>
    </article>`;
  document.body.append(dialog);
  dialog.querySelector('.reader__close').addEventListener('click', () => dialog.close());
  dialog.querySelector('.reader__share').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', (e) => { if (e.target === dialog) dialog.close(); }); // clique fora da folha
  dialog.addEventListener('close', () => document.documentElement.classList.remove('is-reading'));
}

/** Abre a leitura completa. Sem texto longo, mostra o trecho curto como corpo. */
export function openReader(t) {
  if (!t) return;
  if (!dialog) build();
  const $ = (s) => dialog.querySelector(s);
  const themes = $('.reader__themes');
  themes.replaceChildren();
  t.themes.forEach((name, i) => {
    if (i) themes.insertAdjacentHTML('beforeend', STAR);
    themes.append(Object.assign(document.createElement('span'), { textContent: name }));
  });
  $('.reader__title').textContent = t.text;
  $('.reader__meta').textContent = [t.role, t.age, t.country, monthYear(t.date)].filter(Boolean).join(', ');
  $('.reader__body').replaceChildren(...(t.body || []).map((para) => Object.assign(document.createElement('p'), { textContent: para })));
  $('.reader__sample').hidden = !t.sample;
  document.documentElement.classList.add('is-reading');
  dialog.showModal();
  dialog.scrollTop = 0;
}
