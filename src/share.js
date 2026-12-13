import { getHarfClient } from './harf-client.js';
import { attachmentType, normalizeCode, PARTICIPANT_CODE, submitTestimony } from './submit.js';

const form = document.querySelector('.share-form');

if (form) {
  const $ = (s, root = form) => root.querySelector(s);
  const $$ = (s, root = form) => [...root.querySelectorAll(s)];
  const el = form.elements;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const MIN = 20;
  const MAX_FILES = 5;
  const MAX_BYTES = 50 * 1024 * 1024;
  const TYPES = $('#f-files').accept.split(',');
  const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  const DRAFT = 'harf:share-draft';
  const ORDER = ['story', 'context', 'choices'];
  const VERSION = $('[data-consent-version]').textContent.trim();

  let step = 'story';
  let files = [];

  // --- mensagens de erro --------------------------------------------------------------------------
  const showError = (id, msg) => {
    const p = $(`#${id}`);
    p.textContent = msg || '';
    p.hidden = !msg;
  };

  // --- campos que aparecem conforme a resposta ----------------------------------------------------
  // data-when="nome": aparece quando algo está marcado ou escrito; "nome=valor": quando aquele valor está marcado
  function syncWhen() {
    for (const box of $$('[data-when]')) {
      const [name, value] = box.dataset.when.split('=');
      box.hidden = !$$(`[name="${name}"]`).some((i) => (i.type === 'checkbox' || i.type === 'radio'
        ? i.checked && (value === undefined || i.value === value)
        : i.value.trim() !== ''));
    }
    // "outras ferramentas" não repete a principal e some para quem não usa IA
    const main = el.mainAiTool.value;
    $('[data-field="otherAiTools"]').hidden = main === "I don't use AI";
    for (const box of $$('input[name="otherAiTools"]')) {
      box.closest('.chip').hidden = box.value === main;
      if (box.value === main) box.checked = false;
    }
  }

  // --- contador da história ------------------------------------------------------------------------
  function count() {
    const n = el.testimony.value.trim().length;
    $('#testimony-count').textContent = n < MIN ? `${MIN - n} more characters to continue` : `${n.toLocaleString('en')} characters`;
    if (n >= MIN && !$('#testimony-error').hidden) { // já dá para seguir: o aviso sai
      showError('testimony-error', '');
      el.testimony.setAttribute('aria-invalid', 'false');
    }
  }

  // --- sugestões de pergunta ----------------------------------------------------------------------
  function choosePrompt(id, { focus = true } = {}) {
    const button = id ? $(`.prompts__item[data-prompt="${id}"]`) : null;
    el.prompt.value = button ? id : '';
    $('.prompt-chosen').hidden = !button;
    $('.prompt-chosen__text').textContent = button ? button.textContent : '';
    for (const b of $$('.prompts__item')) b.setAttribute('aria-pressed', String(b === button));
    if (button && focus) {
      $('.prompts').open = false;
      el.testimony.focus();
    }
  }
  for (const b of $$('.prompts__item')) b.addEventListener('click', () => { choosePrompt(b.dataset.prompt); save(); });
  $('.prompt-chosen__clear').addEventListener('click', () => { choosePrompt(null); save(); el.testimony.focus(); });

  // --- arquivos --------------------------------------------------------------------------------------
  const fileInput = $('#f-files');
  const sizeLabel = (b) => (b >= 1024 * 1024 ? `${(b / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);
  const accepted = (file) => TYPES.includes(attachmentType(file));

  function drawFiles() {
    $('.files__list').replaceChildren(...files.map((f, i) => {
      const li = document.createElement('li');
      const name = Object.assign(document.createElement('span'), { className: 'files__name', textContent: f.name });
      const size = Object.assign(document.createElement('span'), { className: 'files__size', textContent: sizeLabel(f.size) });
      const remove = Object.assign(document.createElement('button'), { type: 'button', className: 'link-button', textContent: 'Remove' });
      remove.setAttribute('aria-label', `Remove ${f.name}`);
      remove.addEventListener('click', () => { files.splice(i, 1); drawFiles(); showError('files-error', ''); fileInput.focus(); });
      li.append(name, size, remove);
      return li;
    }));
  }

  fileInput.addEventListener('change', () => {
    const problems = [];
    for (const f of fileInput.files) {
      if (files.length >= MAX_FILES) { problems.push(`You can add up to ${MAX_FILES} files.`); break; }
      if (!accepted(f)) { problems.push(`“${f.name}” isn’t an image, audio or video file we can take.`); continue; }
      if (f.size > MAX_BYTES) { problems.push(`“${f.name}” is larger than 50 MB.`); continue; }
      files.push(f);
    }
    fileInput.value = '';
    drawFiles();
    showError('files-error', problems.join(' '));
  });

  // --- respostas únicas podem ser desmarcadas (tudo no contexto é opcional) --------------------------
  let armed = null;
  form.addEventListener('pointerdown', (e) => {
    const radio = e.target.closest('label')?.querySelector('input[type="radio"]');
    armed = radio && radio.checked ? radio : null;
  });
  form.addEventListener('click', (e) => {
    if (e.target.matches('input[type="radio"]') && e.target === armed) {
      e.target.checked = false;
      armed = null;
      syncWhen();
      save();
    }
  });

  // --- etapas ----------------------------------------------------------------------------------------
  function checkStory() {
    let first = null;
    const n = el.testimony.value.trim().length;
    if (n < MIN) {
      showError('testimony-error', `Write at least ${MIN} characters so we can understand the moment.`);
      first = el.testimony;
    } else showError('testimony-error', '');
    if (el.hasCode.checked) {
      const code = normalizeCode(el.participantCode.value);
      el.participantCode.value = code;
      if (!PARTICIPANT_CODE.test(code)) {
        showError('code-error', 'That code doesn’t look right. Check it, or untick “I have a participant code”.');
        first ||= el.participantCode;
      } else showError('code-error', '');
    }
    el.testimony.setAttribute('aria-invalid', String(n < MIN));
    if (first) first.focus();
    return !first;
  }

  function checkChoices() {
    let msg = '';
    let field = null;
    if (!el.consentResearch.checked) {
      msg = 'Please agree to storage and analysis to submit.';
      field = el.consentResearch;
    } else if (el.consentContact.checked && !EMAIL.test(el.email.value.trim())) {
      msg = 'Add an email so we can contact you, or untick the interview box.';
      field = el.email;
    }
    showError('choices-error', msg);
    field?.focus();
    return !msg;
  }

  function go(to, { focus = true } = {}) {
    step = to;
    for (const s of $$('.step')) s.hidden = s.dataset.step !== to;
    const at = ORDER.indexOf(to);
    for (const li of document.querySelectorAll('.steps__item')) {
      const i = ORDER.indexOf(li.dataset.step);
      li.classList.toggle('is-done', to === 'done' || i < at);
      if (li.dataset.step === to) li.setAttribute('aria-current', 'step');
      else li.removeAttribute('aria-current');
    }
    if (focus) {
      const pad = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0;
      const top = document.querySelector('.share__wrap').getBoundingClientRect().top + window.scrollY - pad;
      if (window.scrollY > top) window.scrollTo({ top, behavior: reduce ? 'auto' : 'smooth' });
      $(`.step[data-step="${to}"] .step__title`).focus({ preventScroll: true });
    }
    if (to !== 'done') save(); // depois do envio não sobra rascunho
  }

  const next = () => {
    if (step === 'story' && !checkStory()) return;
    go(ORDER[ORDER.indexOf(step) + 1]);
  };

  form.addEventListener('click', (e) => {
    const button = e.target.closest('[data-go]');
    if (!button) return;
    if (ORDER.indexOf(button.dataset.go) > ORDER.indexOf(step)) next();
    else go(button.dataset.go);
  });

  // --- envio -------------------------------------------------------------------------------------------
  const submitButton = $('.share-form__submit');
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (submitButton.disabled || step === 'done') return;
    if (step !== 'choices') { next(); return; }
    if (!checkChoices()) return;
    const fields = new FormData(form);
    const label = submitButton.querySelector('span');
    submitButton.disabled = true;
    label.textContent = 'Submitting…';
    form.inert = true;
    try {
      const client = await getHarfClient();
      const result = await submitTestimony(client, fields, files, VERSION);
      $('.step--done .step__lead').textContent = fields.has('consentPublish')
        ? 'Your story is now public in the Living Archive.'
        : 'Your story was saved privately.';
      $('.code-card__code').textContent = result.participantCode;
      $('.code-card__copy').textContent = 'Copy code';
      clearDraft();
      files = [];
      form.reset();
      form.inert = false;
      go('done');
    } catch (error) {
      showError('choices-error', error?.message || 'HARF could not confirm the submission. Your draft is still here.');
    } finally {
      form.inert = false;
      submitButton.disabled = false;
      label.textContent = 'Submit testimony';
    }
  });
  submitButton.disabled = false;

  $('.code-card__copy').addEventListener('click', async (e) => {
    const button = e.currentTarget;
    const code = $('.code-card__code').textContent;
    try {
      await navigator.clipboard.writeText(code);
      button.textContent = 'Copied';
    } catch {
      window.getSelection().selectAllChildren($('.code-card__code')); // sem acesso à área de transferência: seleciona para copiar à mão
    }
  });

  $('[data-restart]').addEventListener('click', () => {
    form.reset();
    files = [];
    drawFiles();
    choosePrompt(null, { focus: false });
    for (const id of ['testimony-error', 'files-error', 'code-error', 'choices-error']) showError(id, '');
    syncWhen();
    count();
    go('story');
  });

  // --- rascunho nesta aba ----------------------------------------------------------------------------
  function save() {
    try {
      const values = {};
      for (const f of form.elements) {
        if (!f.name || f.type === 'file' || f.name === 'website') continue;
        if (f.type === 'checkbox' || f.type === 'radio') { if (f.checked) (values[f.name] ||= []).push(f.value); }
        else values[f.name] = f.value;
      }
      sessionStorage.setItem(DRAFT, JSON.stringify({ step: step === 'done' ? 'story' : step, values, consentVersion: VERSION }));
    } catch { /* sem armazenamento: o formulário funciona igual, só não guarda o rascunho */ }
  }
  function clearDraft() {
    try { sessionStorage.removeItem(DRAFT); } catch { /* idem */ }
  }
  function restore() {
    let draft = null;
    try { draft = JSON.parse(sessionStorage.getItem(DRAFT)); } catch { /* idem */ }
    if (!draft?.values) return;
    for (const f of form.elements) {
      if (!f.name || f.type === 'file' || !(f.name in draft.values)) continue;
      if (f.name === 'consentPublish') continue;
      if (f.name.startsWith('consent') && draft.consentVersion !== VERSION) continue;
      const v = draft.values[f.name];
      if (f.type === 'checkbox' || f.type === 'radio') f.checked = Array.isArray(v) && v.includes(f.value);
      else f.value = v;
    }
    if (draft.values.prompt) choosePrompt(draft.values.prompt, { focus: false });
    if (ORDER.includes(draft.step) && draft.step !== 'story' && draft.values.testimony?.trim().length >= MIN) go(draft.step, { focus: false });
  }

  el.consentPublish.checked = false;
  form.addEventListener('input', (event) => {
    if (event.target === el.testimony) el.consentPublish.checked = false;
    count(); syncWhen(); save();
  });
  form.addEventListener('change', () => { syncWhen(); save(); });

  restore();
  syncWhen();
  count();
}
