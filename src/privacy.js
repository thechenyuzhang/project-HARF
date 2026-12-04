// Pedido para retirar ou apagar uma contribuição (página de privacidade).
import { send, demo } from './submit.js';

const form = document.querySelector('.removal');
if (form) {
  const err = form.querySelector('#removal-error');
  const done = form.querySelector('.removal__done');
  const fail = (msg, field) => { err.textContent = msg; err.hidden = false; field?.focus(); };
  form.querySelector('.preview-note').hidden = !demo;

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const { removalCode, removalEmail, removalWhich } = form.elements;
    const code = removalCode.value.trim();
    const email = removalEmail.value.trim();
    const which = removalWhich.value.trim();
    done.hidden = true;
    if (!code && !which) return fail('Add your participant code, or tell us which contribution to remove.', removalWhich);
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return fail('Check the email address, or leave it empty.', removalEmail);
    err.hidden = true;
    const button = form.querySelector('button[type="submit"]');
    button.disabled = true;
    try {
      const res = await send('removals', JSON.stringify({ participantCode: code || null, email: email || null, which: which || null }));
      done.textContent = res.demo
        ? 'This prototype doesn’t send requests anywhere yet, so nothing left your browser.'
        : `Request received.${email ? ' We’ll reply to the email you left.' : ''}`;
      done.hidden = false;
      form.reset();
    } catch {
      fail('Something went wrong. Please try again.');
    } finally {
      button.disabled = false;
    }
  });
}
