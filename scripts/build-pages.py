# Monta as páginas internas (archive.html, timeline.html, share.html, privacy.html) com o mesmo <head>,
# cabeçalho e rodapé de index.html. O conteúdo do arquivo e da timeline não fica aqui: vem dos dados
# (data/*.json) e é desenhado no navegador.
# Rodar de novo depois de mudar o cabeçalho ou o rodapé da página inicial: python3 scripts/build-pages.py
import pathlib
from html import escape as esc

root = pathlib.Path(__file__).resolve().parent.parent
src = (root / 'index.html').read_text()

HEAD = src[:src.index('<script type="module" src="src/observatory.js">')].rstrip() + '\n'
HEADER = src[src.index('  <body id="top">'):src.index('</header>') + len('</header>')]
HEADER = HEADER.replace('href="#about"', 'href="./#about"')
FOOTER = src[src.index('    <footer class="site-footer">'):src.index('</footer>') + len('</footer>')]
FOOTER = FOOTER.replace('href="#about"', 'href="./#about"')

BOX = '<svg class="ink-box" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d="M-3 4 C 28 1.5, 66 5.5, 102 2" /><path d="M-1 97 C 30 99.5, 72 95, 104 98.5" /><path d="M2 -7 C 0.6 30, 3.2 68, 1.6 106" /><path class="ink-box__heavy" d="M98.4 -10 C 99.6 28, 97.2 70, 98.8 112" /></svg>'


DESCRIPTION = 'HARF documents, in people’s own words, how artificial intelligence is reshaping the way we think, learn, work and relate to one another.'
DESCRIPTIONS = {
    'archive.html': 'The Living Archive: anonymised stories, in people’s own words, about how AI is changing the way they think, work and live.',
    'timeline.html': 'A short history of the AI boom, from the 2017 Transformer paper to today, and what changed for people along the way.',
    'share.html': 'Tell HARF about a moment when AI changed how you think, work, create or see yourself. No name needed.',
    'privacy.html': 'How HARF treats what you share: what we collect, what may be published, and how to remove a contribution.',
}


def page(name, title, css, js, body_class, current, main):
    head = HEAD.replace('<title>HARF | Human Agency, Reasoning &amp; Futures</title>', f'<title>{title} | HARF</title>')
    head = head.replace(f'content="{DESCRIPTION}"', f'content="{DESCRIPTIONS[name]}"')
    head = head.replace('<link rel="stylesheet" href="src/styles.css" />', f'<link rel="stylesheet" href="src/styles.css" />\n    <link rel="stylesheet" href="src/{css}" />')
    head += f'    <script type="module" src="src/{js}"></script>\n  </head>\n'
    header = HEADER.replace('<body id="top">', f'<body id="top" class="{body_class}">')
    header = header.replace(f'<li><a href="{current}">', f'<li><a href="{current}" aria-current="page">')
    header = header.replace(f'<a href="{current}" class="site-nav__cta">', f'<a href="{current}" class="site-nav__cta" aria-current="page">')
    footer = FOOTER.replace(f'<li><a href="{current}">', f'<li><a href="{current}" aria-current="page">')
    (root / name).write_text(head + header + main + '\n\n' + footer + '\n  </body>\n</html>\n')
    print(f'{name} written')


page('archive.html', 'The Living Archive', 'archive.css', 'archive.js', 'arc-page', 'archive.html', f'''

    <main id="main" class="arc">
      <section class="page-intro">
        <h1>The Living <em>Archive</em></h1>
        <p class="page-intro__lead">How people are experiencing the AI transition, in their own words.</p>
        <p class="page-intro__note">Anonymised excerpts, published with permission after editorial review.</p>
      </section>

      <section class="words" aria-labelledby="words-title">
        <div class="words__head">
          <h2 id="words-title">What people are writing about</h2>
          <p class="words__people" aria-live="polite"></p>
        </div>
        <div class="words__stage">
          <svg class="cloud" role="group" aria-labelledby="words-title" aria-describedby="words-note"></svg>
          <p class="words__tip" hidden></p>
          <p class="words__empty" hidden>The cloud appears once a few more people have shared their stories.</p>
        </div>
        <p class="words__note" id="words-note"></p>
      </section>

      <section class="stories" id="stories" aria-labelledby="stories-title">
        <div class="stories__bar">
          <div class="themes" role="group" aria-label="Show one theme"></div>
          <div class="stories__tools">
            <label class="stories__search">
              {BOX}
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10.5 4.2 C 6.6 4, 4 7, 4.3 10.6 C 4.6 14.4, 7.6 16.8, 11 16.4 C 14.6 16, 16.9 13, 16.4 9.6 C 16 6.4, 13.6 4.4, 10.5 4.2 M15 15.2 L 20.4 20.6" /></svg>
              <span class="visually-hidden">Search the stories</span>
              <input type="search" name="q" placeholder="Search the stories" autocomplete="off" />
            </label>
            <label class="stories__order">
              <span class="visually-hidden">Order</span>
              <select name="order"><option value="new">Newest first</option><option value="old">Oldest first</option></select>
            </label>
          </div>
          <p class="stories__status" aria-live="polite"></p>
        </div>

        <div class="stories__featured"></div>
        <h2 class="stories__title" id="stories-title">All stories</h2>
        <div class="stories__grid"></div>
        <div class="stories__more-wrap">
          <button type="button" class="ink-button stories__more" hidden>{BOX}<span>Show more stories</span></button>
        </div>
      </section>

      <button type="button" class="fresh" hidden></button>
    </main>''')

page('timeline.html', 'Timeline', 'timeline.css', 'timeline.js', 'tl-page', 'timeline.html', f'''

    <!-- filtro de traço de pincel usado pelas ilustrações -->
    <svg width="0" height="0" style="position:absolute" aria-hidden="true">
      <defs>
        <filter id="tl-brush" x="-5%" y="-5%" width="110%" height="110%">
          <feTurbulence type="fractalNoise" baseFrequency="0.045" numOctaves="2" seed="3" result="n" />
          <feDisplacementMap in="SourceGraphic" in2="n" scale="4.5" xChannelSelector="R" yChannelSelector="G" />
        </filter>
      </defs>
    </svg>

    <main id="main" class="tl">
      <section class="page-intro">
        <p class="page-intro__pre">A short history of the AI boom</p>
        <h1>How we got <em>here</em></h1>
        <p class="page-intro__lead">
          In under a decade, artificial intelligence went from a research paper to something people
          talk to every day. Each dot below is one moment; see how they crowd together as the years go on.
        </p>
        <div class="kinds" role="group" aria-label="Show one kind of event"></div>
        <p class="kinds__status" aria-live="polite"></p>
      </section>

      <nav class="overview" aria-label="Jump to a year">
        <div class="overview__inner">
          <div class="overview__plot" aria-hidden="true">
            <span class="overview__now"></span>
            <ol class="overview__dots"></ol>
          </div>
          <ol class="overview__years"></ol>
          <p class="overview__tip" hidden><span class="overview__tip-when"></span><span class="overview__tip-title"></span></p>
        </div>
      </nav>

      <div class="tl-chapters" aria-live="polite"></div>

      <section class="tl-end">
        <p class="tl-end__lead">The next entry is yours.</p>
        <p>Tell us about a moment when AI changed how you think, work, create, or see yourself.</p>
        <div class="tl-end__actions">
          <a class="ink-button ink-button--solid" href="share.html">{BOX}<span>Share your story</span></a>
          <a class="ink-button" href="archive.html">{BOX}<span>Explore the Living Archive</span></a>
        </div>
        <p class="tl-end__sources">Dates come from public announcements and news reports. Spotted an error? Tell us.</p>
      </section>
    </main>''')


# --- Compartilhar: o formulário do site antigo (harf.media/share), em três etapas -----------------
# Textos, perguntas e opções copiados do site antigo. O envio fica em src/share.js.

# moldura à mão para uma folha alta: em % da folha, então os números são pequenos
SHEET_BOX = '<svg class="ink-box" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d="M-0.8 0.45 C 28 0.2, 66 0.6, 100.6 0.3" /><path d="M-0.4 99.6 C 30 99.85, 72 99.4, 101 99.75" /><path d="M0.55 -0.8 C 0.2 30, 0.85 68, 0.45 100.8" /><path class="ink-box__heavy" d="M99.5 -1.1 C 99.85 28, 99.2 70, 99.6 101.1" /></svg>'
# círculo riscado à mão: acende em amarelo quando a resposta é escolhida, como uma estrela
NODE = '<svg class="choice__node" viewBox="-12 -12 24 24" aria-hidden="true"><circle class="choice__fill" r="5.2" /><path d="M-0.8 -8 C 4.6 -8.2, 8.2 -4.4, 8 0.4 C 7.8 5, 4.2 8.1, -0.4 8 C -5 7.9, -8.1 4.4, -8 -0.4 C -7.9 -4.8, -4.6 -7.9, 0.4 -8.1 C 1.8 -8.1, 2.8 -7.8, 3.8 -7.3" /></svg>'
# quadradinho riscado à mão com o visto
CHECK = '<svg class="tick" viewBox="0 0 24 24" aria-hidden="true"><path d="M4.2 3.6 C 9 3.3, 15 3.7, 20.2 3.5 C 20.5 9, 20.3 14.6, 20.5 20.3 C 15 20.6, 9.4 20.3, 3.8 20.5 C 3.5 15, 3.8 9.2, 3.6 4.4" /><path class="tick__mark" pathLength="1" d="M7.4 12.4 C 8.6 13.6, 9.8 15, 10.8 16.4 C 12.8 12.6, 15.2 9.2, 18.6 6" /></svg>'
STAR4 = '<svg class="share-note__star" viewBox="-12 -12 24 24" aria-hidden="true"><path d="M0 -11 L1.9 -1.9 L11 0 L1.9 1.9 L0 11 L-1.9 1.9 L-11 0 L-1.9 -1.9 Z"/></svg>'

NOTICED = ["I rely on it more than I expected.", "I feel more capable with it.", "I sometimes question my own abilities.", "I haven't noticed much change.", "I'm still figuring it out."]
PROMPTS = [
    ('moment', 'Tell us about a moment when AI changed something in your life — or made you question something you previously believed.'),
    ('confidence', 'Has AI changed how confident you feel about your own thinking?'),
    ('hidden', 'Have you ever hidden how much you rely on AI?'),
    ('discovery', "Has AI helped you discover an ability you didn't know you had?"),
    ('speed', 'Do you sometimes feel overwhelmed by the speed of technological change?'),
    ('learning', 'Has AI changed how you learn or approach difficult problems?'),
    ('delegated', 'Is there something you no longer do yourself because AI does it for you?'),
    ('understood', 'What do you wish your professors, colleagues, or employers understood about your experience?'),
]
AGES = ['18–24', '25–34', '35–44', '45–54', '55–64', '65+']
GENDERS = ['Woman', 'Man', 'Non-binary', 'Self-describe']
ACADEMIC = ['Undergraduate', "Master's", 'PhD', 'Postdoc', 'Faculty', 'Staff', 'Not in academia']
RELATIONSHIP = ['Student', 'Educator', 'Researcher', 'Professional', 'Other']
TOOLS = ['ChatGPT (OpenAI)', 'Claude (Anthropic)', 'Gemini (Google)', 'DeepSeek', 'Copilot (Microsoft)', 'Meta AI', 'Perplexity', 'Grok (xAI)', 'Le Chat (Mistral)', 'Qwen (Alibaba)', 'Other', "I don't use AI"]
FREQUENCY = ['Several times a day', 'About daily', 'A few times a week', 'A few times a month', 'Rarely', 'Never']
DURATION = ['Under 6 months', '6–12 months', '1–2 years', '2+ years']
USES = ['Writing', 'Studying', 'Research and reading', 'Coding', 'Brainstorming', 'Work tasks', 'Conversation or support', 'Other']
FEELINGS = ['Excited', 'Empowered', 'Curious', 'Anxious', 'Overwhelmed', 'Dependent', 'Conflicted', 'Skeptical', 'Other']
CONSENT = {
    'research': 'I am 18 or older, and I agree that HARF may store my contribution and analyze it for the research purposes described in the privacy notice. This is required to submit.',
    'review': 'I understand that every story is reviewed before publication, and that submitting does not guarantee it will be published. This is required to submit.',
    'publish': 'HARF may publish an anonymized excerpt of my contribution in the Living Archive after editorial review. Nothing is published automatically.',
    'contact': 'HARF may contact me about a future interview. My contact details are stored separately from my testimony and never published.',
    'revisit': 'HARF may email me in about six months to invite me to revisit my answers. My email is stored separately from my contribution, never published, and used for nothing else.',
}
CONSENT_VERSION = '2026-11-18.v4'
FILE_TYPES = 'image/jpeg,image/png,image/webp,image/gif,image/heic,image/heif,audio/mpeg,audio/mp4,audio/x-m4a,audio/wav,audio/webm,audio/ogg,video/mp4,video/quicktime,video/webm'
COUNTRIES = '''Afghanistan|Albania|Algeria|Andorra|Angola|Antigua and Barbuda|Argentina|Armenia|Australia|Austria|Azerbaijan|Bahamas|Bahrain|Bangladesh|Barbados|Belarus|Belgium|Belize|Benin|Bhutan|Bolivia|Bosnia and Herzegovina|Botswana|Brazil|Brunei|Bulgaria|Burkina Faso|Burundi|Cabo Verde|Cambodia|Cameroon|Canada|Central African Republic|Chad|Chile|China|Colombia|Comoros|Congo|Costa Rica|Côte d’Ivoire|Croatia|Cuba|Cyprus|Czechia|Democratic Republic of the Congo|Denmark|Djibouti|Dominica|Dominican Republic|Ecuador|Egypt|El Salvador|Equatorial Guinea|Eritrea|Estonia|Eswatini|Ethiopia|Fiji|Finland|France|Gabon|Gambia|Georgia|Germany|Ghana|Greece|Grenada|Guatemala|Guinea|Guinea-Bissau|Guyana|Haiti|Honduras|Hong Kong|Hungary|Iceland|India|Indonesia|Iran|Iraq|Ireland|Israel|Italy|Jamaica|Japan|Jordan|Kazakhstan|Kenya|Kiribati|Kosovo|Kuwait|Kyrgyzstan|Laos|Latvia|Lebanon|Lesotho|Liberia|Libya|Liechtenstein|Lithuania|Luxembourg|Madagascar|Malawi|Malaysia|Maldives|Mali|Malta|Marshall Islands|Mauritania|Mauritius|Mexico|Micronesia|Moldova|Monaco|Mongolia|Montenegro|Morocco|Mozambique|Myanmar|Namibia|Nauru|Nepal|Netherlands|New Zealand|Nicaragua|Niger|Nigeria|North Korea|North Macedonia|Norway|Oman|Pakistan|Palau|Palestine|Panama|Papua New Guinea|Paraguay|Peru|Philippines|Poland|Portugal|Puerto Rico|Qatar|Romania|Russia|Rwanda|Saint Kitts and Nevis|Saint Lucia|Saint Vincent and the Grenadines|Samoa|San Marino|São Tomé and Príncipe|Saudi Arabia|Senegal|Serbia|Seychelles|Sierra Leone|Singapore|Slovakia|Slovenia|Solomon Islands|Somalia|South Africa|South Korea|South Sudan|Spain|Sri Lanka|Sudan|Suriname|Sweden|Switzerland|Syria|Taiwan|Tajikistan|Tanzania|Thailand|Timor-Leste|Togo|Tonga|Trinidad and Tobago|Tunisia|Türkiye|Turkmenistan|Tuvalu|Uganda|Ukraine|United Arab Emirates|United Kingdom|United States|Uruguay|Uzbekistan|Vanuatu|Vatican City|Venezuela|Vietnam|Yemen|Zambia|Zimbabwe'''.split('|')


def error(id):
    return f'<p class="field__error" id="{id}" hidden></p>'


def choices(name, legend):
    rows = ''.join(f'\n            <label class="choice"><input type="radio" name="{name}" value="{esc(o)}" />{NODE}<span>{esc(o)}</span></label>' for o in NOTICED)
    return f'''<fieldset class="field">
          <legend class="q">{esc(legend)}</legend>
          <div class="choices">{rows}
          </div>
        </fieldset>'''


def chips(name, legend, options, multi=False, after=''):
    kind = 'checkbox' if multi else 'radio'
    items = ''.join(f'<label class="chip"><input type="{kind}" name="{name}" value="{esc(o)}" /><span>{esc(o)}</span></label>' for o in options)
    return f'''<fieldset class="field" data-field="{name}">
            <legend class="field__label">{esc(legend)}</legend>
            <div class="chips">{items}</div>{after}
          </fieldset>'''


def text(name, label, placeholder='', datalist=None, when=None, kind='text', autocomplete='off', maxlength=120):
    attrs = f' placeholder="{esc(placeholder)}"' if placeholder else ''
    attrs += f' list="{datalist}"' if datalist else ''
    show = f' data-when="{when}" hidden' if when else ''
    return f'''<div class="field"{show}>
            <label class="field__label" for="f-{name}">{esc(label)}</label>
            <input class="input" id="f-{name}" name="{name}" type="{kind}" maxlength="{maxlength}" autocomplete="{autocomplete}"{attrs} />
          </div>'''


def select(name, label, options):
    opts = '<option value="">Prefer not to say</option>' + ''.join(f'<option>{esc(o)}</option>' for o in options)
    return f'''<div class="field">
            <label class="field__label" for="f-{name}">{esc(label)}</label>
            <span class="select"><select class="input" id="f-{name}" name="{name}">{opts}</select></span>
          </div>'''


def consent(name, title, body, required):
    tag = 'Required' if required else 'Optional'
    cls = 'consent__tag consent__tag--required' if required else 'consent__tag'
    return f'''<label class="consent">
            <input type="checkbox" name="{name}" />{CHECK}
            <span class="consent__text"><span class="consent__title">{esc(title)}<span class="{cls}">{tag}</span></span><span class="consent__body">{esc(body)}</span></span>
          </label>'''


prompts = ''.join(f'\n              <li><button type="button" class="prompts__item" data-prompt="{pid}">{esc(t)}</button></li>' for pid, t in PROMPTS)
countries = ''.join(f'<option value="{esc(c)}"></option>' for c in COUNTRIES)

page('share.html', 'Share your story', 'share.css', 'share.js', 'share-page', 'share.html', f'''

    <main id="main" class="share">
      <section class="page-intro">
        <p class="page-intro__pre">Share your experience</p>
        <h1>Share your <em>story</em></h1>
        <p class="page-intro__lead">Tell us about a moment when AI changed how you think, work, create, or see yourself.</p>
        <p class="page-intro__note">No name needed. Nothing is published without your permission.</p>
      </section>

      <div class="share__wrap">
        <ol class="steps">
          <li class="steps__item" data-step="story" aria-current="step"><span class="steps__node" aria-hidden="true"></span>Your story</li>
          <li class="steps__item" data-step="context"><span class="steps__node" aria-hidden="true"></span>Context</li>
          <li class="steps__item" data-step="choices"><span class="steps__node" aria-hidden="true"></span>Your choices</li>
        </ol>

        <form class="share-form" novalidate>
          {SHEET_BOX}
          <p class="preview-note" hidden>This is a preview of the new site: you can try the form, but stories are not sent anywhere yet.</p>

          <!-- 1. A história -->
          <section class="step" data-step="story" aria-labelledby="step-story">
            <h2 class="step__title" id="step-story" tabindex="-1">Your story</h2>
            {choices('noticedChange', 'Have you noticed AI changing the way you think?')}
            <div class="field" data-when="noticedChange" hidden>
              <label class="field__label" for="f-firstNoticed">Can you remember a moment when you first noticed this?</label>
              <textarea class="input input--area" id="f-firstNoticed" name="firstNoticed" rows="3" maxlength="5000"></textarea>
            </div>

            <div class="field">
              <label class="q" for="f-testimony">Can you describe a specific moment when AI changed something about the way you think, work, learn, or relate to others?</label>
              <p class="field__hint" id="testimony-hint">A concrete moment matters more than a general opinion. Any language, any length.</p>
              <details class="prompts">
                <summary>Need a prompt?</summary>
                <ul>{prompts}
                </ul>
              </details>
              <p class="prompt-chosen" hidden><span class="prompt-chosen__text"></span><button type="button" class="link-button prompt-chosen__clear">Remove the prompt</button></p>
              <input type="hidden" name="prompt" />
              <textarea class="input input--lined" id="f-testimony" name="testimony" rows="9" maxlength="20000" placeholder="Start writing…" aria-describedby="testimony-hint testimony-count testimony-error"></textarea>
              <p class="field__foot"><span>Saved in this browser tab until you submit.</span><span class="field__count" id="testimony-count" aria-live="polite"></span></p>
              {error('testimony-error')}
            </div>

            <div class="field files">
              <span class="field__label" id="files-label">Add images, audio or video (optional)</span>
              <p class="field__hint" id="files-hint">Up to 5 files, 50 MB each. Avoid faces or names that could identify you or others.</p>
              <input class="visually-hidden files__input" type="file" id="f-files" name="files" multiple accept="{FILE_TYPES}" aria-labelledby="files-label" aria-describedby="files-hint files-error" />
              <label class="ink-button files__pick" for="f-files">{BOX}<span>Choose files</span></label>
              <ul class="files__list"></ul>
              {error('files-error')}
            </div>

            <div class="field">
              <label class="check"><input type="checkbox" name="hasCode" />{CHECK}<span><span class="check__title">I have a participant code</span><span class="field__hint">Links this to your earlier stories.</span></span></label>
              <div class="field field--code" data-when="hasCode" hidden>
                <label class="field__label" for="f-participantCode">Participant code</label>
                <input class="input" id="f-participantCode" name="participantCode" autocomplete="off" spellcheck="false" maxlength="40" placeholder="HARF-7K2M-QX9D-4TPA" aria-describedby="code-hint code-error" />
                <p class="field__hint" id="code-hint">Codes look like HARF-7K2M-QX9D-4TPA.</p>
                {error('code-error')}
              </div>
            </div>

            <p class="share-note">{STAR4}<span>Your story doesn't have to be your final word. You can return to it later, reflect on what has changed, and add a new chapter. Your original account will remain part of the archive.</span></p>
            <div class="step__actions">
              <button type="button" class="ink-button ink-button--solid" data-go="context">{BOX}<span>Continue</span></button>
            </div>
          </section>

          <!-- 2. Contexto: tudo opcional -->
          <section class="step" data-step="context" aria-labelledby="step-context" hidden>
            <h2 class="step__title" id="step-context" tabindex="-1">A little context</h2>
            <p class="step__lead">All optional. Skip anything. No names.</p>

            <h3 class="group__title">About you</h3>
            {chips('ageRange', 'Age range', AGES)}
            {chips('gender', 'Gender', GENDERS, after=chr(10) + '            ' + text('genderSelf', 'Gender, self-described', 'In your own words', when='gender=Self-describe'))}
            <div class="fields-row">
            {text('countryNow', 'Which country are you in right now?', datalist='harf-countries')}
            {text('countryOfBirth', 'Country of birth', datalist='harf-countries')}
            </div>
            <div class="fields-row">
            {text('firstLanguage', 'First language (or languages)', 'Portuguese, English')}
            {select('academicStage', 'Academic stage', ACADEMIC)}
            </div>
            {text('field', 'Field of study or work', 'Philosophy, Nursing, Software')}
            {chips('relationship', 'Your relationship with AI', RELATIONSHIP)}
            <datalist id="harf-countries">{countries}</datalist>

            <h3 class="group__title">Your AI use</h3>
            <div class="fields-row">
            {select('mainAiTool', 'Your main AI tool', TOOLS)}
            {select('aiUseFrequency', 'How often do you use AI?', FREQUENCY)}
            </div>
            {chips('otherAiTools', 'Other AI tools you use (choose any)', [t for t in TOOLS if t != "I don't use AI"], multi=True)}
            {chips('aiUseDuration', 'How long have you used AI tools?', DURATION)}
            {chips('aiUses', 'What do you mainly use AI for? (choose any)', USES, multi=True)}
            {chips('feelings', 'How do you feel about AI? (choose any)', FEELINGS, multi=True, after=chr(10) + '            ' + text('feelingOther', 'Other feeling', 'In your own words', when='feelings=Other'))}

            <div class="step__actions">
              <button type="button" class="link-button step__back" data-go="story">Back</button>
              <button type="button" class="ink-button ink-button--solid" data-go="choices">{BOX}<span>Continue</span></button>
            </div>
          </section>

          <!-- 3. Escolhas: o que o Harf pode fazer com a história -->
          <section class="step" data-step="choices" aria-labelledby="step-choices" hidden>
            <h2 class="step__title" id="step-choices" tabindex="-1">How may we use it?</h2>
            <p class="step__lead">The first two are required. Read the <a href="privacy.html">privacy notice</a>.</p>
            <div class="consents">
          {consent('consentResearch', 'Store and analyze my contribution', CONSENT['research'], True)}
          {consent('consentReview', 'Reviewed before publication', CONSENT['review'], True)}
          {consent('consentPublish', 'Publish an anonymized excerpt', CONSENT['publish'], False)}
          {consent('consentContact', 'Contact me for an interview', CONSENT['contact'], False)}
            </div>
            <div class="contact-fields" data-when="consentContact" hidden>
              {text('email', 'Email', kind='email', autocomplete='email', maxlength=200)}
              {text('contactName', 'Name or initials (optional)')}
            </div>
            <!-- campo escondido contra robôs: pessoas não veem nem preenchem -->
            <div class="visually-hidden" aria-hidden="true">
              <label for="f-website">Website</label>
              <input id="f-website" name="website" type="text" tabindex="-1" autocomplete="off" />
            </div>
            {error('choices-error')}
            <div class="step__actions">
              <button type="button" class="link-button step__back" data-go="context">Back</button>
              <button type="submit" class="ink-button ink-button--solid share-form__submit">{BOX}<span>Submit testimony</span></button>
            </div>
            <p class="step__small">Consent version <span data-consent-version>{CONSENT_VERSION}</span></p>
          </section>

          <!-- depois do envio -->
          <section class="step step--done" data-step="done" aria-labelledby="step-done" hidden>
            <h2 class="step__title" id="step-done" tabindex="-1">Thank you for sharing your story</h2>
            <p class="step__lead">An editor reads every story before anything is published, and nothing is published automatically.</p>
            <div class="code-card">
              <p class="code-card__label">Your participant code</p>
              <p class="code-card__code"></p>
              <button type="button" class="link-button code-card__copy">Copy code</button>
              <p class="code-card__note">Use this code whenever you share again, so your stories stay connected without your name. We can't recover it for you.</p>
            </div>
            <p class="share-demo" hidden>This prototype doesn't send stories anywhere yet, so nothing left your browser.</p>
            <div class="step__actions">
              <button type="button" class="link-button" data-restart>Share another story</button>
              <a class="ink-button ink-button--solid" href="archive.html">{BOX}<span>Explore the Living Archive</span></a>
            </div>
          </section>
        </form>
      </div>
    </main>''')


# --- Privacidade: o texto do site antigo (harf.media/privacy), sem mudanças --------------------------
consent_list = ''.join(f'''
          <li><p class="privacy__choice">{esc(title)}<span class="consent__tag">{tag}</span></p><p>{esc(CONSENT[key])}</p></li>''' for title, tag, key in [
    ('Participation', 'Required', 'research'), ('Publication', 'Optional', 'publish'),
    ('Interview', 'Optional', 'contact'), ('Six-month invitation', 'Optional', 'revisit')])

page('privacy.html', 'Privacy & consent', 'share.css', 'privacy.js', 'privacy-page', 'privacy.html', f'''

    <main id="main" class="privacy">
      <section class="page-intro">
        <p class="page-intro__pre">Privacy &amp; consent</p>
        <h1>How we treat what you <em>share</em></h1>
        <p class="page-intro__lead">Your experience is yours. You decide whether it is published and whether you are identified, and you can ask us to remove it at any time.</p>
      </section>

      <div class="prose">
        <h2>Why we ask</h2>
        <p>To keep a record of how people experience AI while it is happening, before memories and interpretations change. Over time it may support journalism, research and comparative studies.</p>
        <h2>What we collect</h2>
        <p>Your story and any images, audio or video you attach. Only if you choose: age range, gender, countries, first language, academic stage, field, and how you use and feel about AI. No name or institution is ever required. HARF is for people aged 18 and over.</p>
        <h2>How it’s stored and used</h2>
        <p>On Amazon Web Services in the United States (Ohio), encrypted in transit and at rest. Only HARF editors can see private records. Your original words are kept exactly as written and used for research and editorial work.</p>
        <h2>What may be published</h2>
        <p>Nothing is published automatically. Only if you allow it, an editor may publish a short excerpt. If you choose to remain anonymous, anything that could identify you is removed and a broad label such as “Student” may be used. Identifiable information is published only with your explicit permission.</p>
        <h2>Your choice of attribution</h2>
        <p>Anonymity is optional. You can choose to remain anonymous or to be identified when your testimony is published. We credit you by name only with your explicit consent. Agreeing to publication does not by itself give permission to identify you.</p>
        <h2>Future contact</h2>
        <p>Two separate, optional choices: an interview, or an invitation to revisit your answers in six months. Emails are stored apart from your story, never published, and used only for what you agreed to.</p>
        <h2>Your participant code</h2>
        <p>Links your contributions over time without identifying you. We store only a one-way fingerprint of it, so we can’t look it up or recover it.</p>
        <h2>The analysis after your story</h2>
        <p>When you submit an English story, a simple word list estimates its tone, with no outside AI service involved. We keep only a broad label (such as “Mixed”) with your contribution, and it is deleted with it. The charts you see count people, leave out any group smaller than five, and round the numbers, so nobody can be picked out.</p>
        <h2>Usage statistics</h2>
        <p>To see whether people find and finish the site, we count visits and steps anonymously, using a random ID kept in your browser. No IP addresses, no advertising or third-party trackers, and nothing is sent if your browser asks not to be tracked. Records expire after 13 months.</p>
        <h2>Your separate choices</h2>
        <p>In the story form, each choice is asked on its own and recorded with your contribution (consent version {CONSENT_VERSION}). You can choose to remain anonymous or be identified when an excerpt of your contribution is published. You are identified only with your explicit consent, as in the structured survey. Permission to publish does not by itself give permission to identify you.</p>
        <ol class="privacy__choices">{consent_list}
        </ol>

        <h2 id="remove">Withdraw or delete a contribution</h2>
        <p>Send a request below; no account is needed. With your participant code we can find everything you shared. We delete the text, attachments, contact details and any published excerpt. Backups clear within 35 days.</p>
        <form class="removal" novalidate>
          {SHEET_BOX}
          <p class="preview-note" hidden>This is a preview of the new site: requests are not sent anywhere yet.</p>
          {text('removalCode', 'Participant code (if you have it)', 'HARF-7K2M-QX9D-4TPA', maxlength=40)}
          {text('removalEmail', 'Email for our reply (optional)', kind='email', autocomplete='email', maxlength=200)}
          <div class="field">
            <label class="field__label" for="f-removalWhich">Which contribution should we remove?</label>
            <textarea class="input input--area" id="f-removalWhich" name="removalWhich" rows="4" maxlength="2000" aria-describedby="removal-error"></textarea>
          </div>
          {error('removal-error')}
          <div class="step__actions">
            <button type="submit" class="ink-button ink-button--solid">{BOX}<span>Request removal</span></button>
          </div>
          <p class="removal__done" role="status" hidden></p>
        </form>
        <p class="privacy__small">The structured survey is hosted by Tally and covered by its own notice.</p>
      </div>
    </main>''')
