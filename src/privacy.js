import { getHarfClient } from './harf-client.js';
import { requestWithdrawal } from './submit.js';

const form = document.querySelector('.removal');
if (form) {
  const errorMessage = form.querySelector('#removal-error');
  const confirmation = form.querySelector('.removal__done');
  const button = form.querySelector('button[type="submit"]');

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (button.disabled) return;
    const { removalCode, removalEmail, removalWhich } = form.elements;
    const replyEmail = removalEmail.value.trim();
    confirmation.hidden = true;
    errorMessage.hidden = true;
    button.disabled = true;
    form.inert = true;
    try {
      const client = await getHarfClient();
      await requestWithdrawal(client, {
        participantCode: removalCode.value,
        message: removalWhich.value,
        replyEmail,
      });
      confirmation.textContent = `Request received.${replyEmail ? ' We’ll reply to the email you left.' : ''}`;
      confirmation.hidden = false;
      form.reset();
    } catch (error) {
      errorMessage.textContent = error?.message || 'HARF could not confirm the request. Your details are still here.';
      errorMessage.hidden = false;
    } finally {
      form.inert = false;
      button.disabled = false;
    }
  });
  button.disabled = false;
}
