// Compartilhar uma história, em três etapas como no site antigo: a história, o contexto (opcional)
// e as escolhas de consentimento. O rascunho fica guardado nesta aba até o envio; o envio vai para
// a API configurada no <head> (submit.js).
import { send, demo } from './submit.js';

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
  const CODE = /^HARF-[A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4}$/;
  const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  const DRAFT = 'harf:share-draft';
  const ORDER = ['story', 'context', 'choices'];
  const VERSION = $('[data-consent-version]').textContent.trim();

  let step = 'story';
  let files = [];

  // sem API configurada, quem chega já fica sabendo que nada será enviado
  $('.preview-note').hidden = !demo;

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
  const accepted = (f) => TYPES.includes(f.type) || (!f.type && /\.(heic|heif)$/i.test(f.name));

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

  // --- código de participante ------------------------------------------------------------------------
  const normalizeCode = (v) => {
    const raw = v.toUpperCase().replace(/[^A-Z0-9]/g, '');
    const rest = raw.startsWith('HARF') ? raw.slice(4) : raw;
    return rest.length === 12 ? `HARF-${rest.slice(0, 4)}-${rest.slice(4, 8)}-${rest.slice(8)}` : v.trim().toUpperCase();
  };
  const newCode = () => {
    const abc = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    const n = crypto.getRandomValues(new Uint32Array(12));
    const s = [...n].map((x) => abc[x % abc.length]).join('');
    return `HARF-${s.slice(0, 4)}-${s.slice(4, 8)}-${s.slice(8)}`;
  };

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
      if (!CODE.test(code)) {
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
    if (!el.consentResearch.checked || !el.consentReview.checked) {
      msg = 'Tick the first two boxes to submit. Both are required.';
      field = !el.consentResearch.checked ? el.consentResearch : el.consentReview;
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
  const one = (name) => (el[name]?.value || '').trim() || null;
  const many = (name) => $$(`input[name="${name}"]:checked`).map((i) => i.value);

  function collect() {
    const feelings = many('feelings');
    return {
      testimony: el.testimony.value.trim(),
      noticedChange: one('noticedChange'),
      firstNoticed: one('noticedChange') ? one('firstNoticed') : null,
      prompt: one('prompt'),
      participantCode: el.hasCode.checked ? normalizeCode(el.participantCode.value) : null,
      context: {
        ageRange: one('ageRange'),
        gender: one('gender') === 'Self-describe' ? one('genderSelf') || 'Self-describe' : one('gender'),
        countryNow: one('countryNow'),
        countryOfBirth: one('countryOfBirth'),
        firstLanguage: one('firstLanguage'),
        academicStage: one('academicStage'),
        field: one('field'),
        relationship: one('relationship'),
        mainAiTool: one('mainAiTool'),
        aiUseFrequency: one('aiUseFrequency'),
        otherAiTools: one('mainAiTool') === "I don't use AI" ? [] : many('otherAiTools'),
        aiUseDuration: one('aiUseDuration'),
        aiUses: many('aiUses'),
        feelings,
        feelingOther: feelings.includes('Other') ? one('feelingOther') : null,
      },
      consents: {
        research: el.consentResearch.checked,
        review: el.consentReview.checked,
        publish: el.consentPublish.checked,
        contact: el.consentContact.checked,
        version: VERSION,
      },
      contact: el.consentContact.checked ? { email: one('email'), name: one('contactName') } : null,
      language: navigator.language || null,
    };
  }

  function finish(code, isDemo) {
    $('.code-card__code').textContent = code;
    $('.code-card__copy').textContent = 'Copy code';
    $('.share-demo').hidden = !isDemo;
    clearDraft();
    go('done');
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (step !== 'choices') { next(); return; } // Enter num campo de texto: segue para a próxima etapa
    if (!checkChoices()) return;
    const button = $('.share-form__submit');
    const label = button.querySelector('span');
    button.disabled = true;
    label.textContent = 'Submitting…';
    try {
      const story = collect();
      if (el.website.value) { finish(story.participantCode || newCode(), true); return; } // robô: finge que enviou
      const body = new FormData();
      body.append('story', JSON.stringify(story));
      for (const f of files) body.append('files', f, f.name);
      const res = await send('stories', body);
      finish(res.participantCode || story.participantCode || newCode(), Boolean(res.demo));
    } catch {
      showError('choices-error', 'Something went wrong. Please try again.');
    } finally {
      button.disabled = false;
      label.textContent = 'Submit testimony';
    }
  });

  $('.code-card__copy').addEventListener('click', async (e) => {
    const code = $('.code-card__code').textContent;
    try {
      await navigator.clipboard.writeText(code);
      e.currentTarget.textContent = 'Copied';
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
      sessionStorage.setItem(DRAFT, JSON.stringify({ step: step === 'done' ? 'story' : step, values }));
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
      const v = draft.values[f.name];
      if (f.type === 'checkbox' || f.type === 'radio') f.checked = Array.isArray(v) && v.includes(f.value);
      else f.value = v;
    }
    if (draft.values.prompt) choosePrompt(draft.values.prompt, { focus: false });
    if (ORDER.includes(draft.step) && draft.step !== 'story' && draft.values.testimony?.trim().length >= MIN) go(draft.step, { focus: false });
  }

  form.addEventListener('input', () => { count(); syncWhen(); save(); });
  form.addEventListener('change', () => { syncWhen(); save(); });

  restore();
  syncWhen();
  count();
}
