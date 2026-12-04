# Dados do site

O site não tem conteúdo escrito no HTML. Os depoimentos e os eventos da Timeline vêm destes
arquivos, lidos pelo navegador. Cada página checa de novo a cada 60 segundos (e quando a aba volta
a ficar visível), então qualquer mudança aparece sem precisar publicar o site de novo.

Para ligar o site a um banco de dados ou API, troque os endereços nas metas do `<head>` de
`index.html` e rode `python3 scripts/build-pages.py`, que copia o `<head>`, o cabeçalho e o rodapé
para as outras páginas (arquivo, timeline, compartilhar e privacidade):

```html
<meta name="harf-archive" content="https://api.exemplo.org/archive" />
<meta name="harf-timeline" content="https://api.exemplo.org/timeline" />
<meta name="harf-refresh" content="60" />
```

O endereço precisa devolver JSON no formato abaixo. Para ver o site recebendo textos ao vivo,
acrescente um depoimento em `archive.json` com a página aberta: em até 60 segundos ele aparece na
constelação e no arquivo, e as palavras dele entram na nuvem.

## archive.json

```json
{
  "updatedAt": "2026-11-26T12:00:00Z",
  "participants": 32,
  "words": [{ "word": "work", "count": 30 }],
  "testimonies": [
    {
      "id": "t1",
      "date": "2026-09-08",
      "theme": "Learning",
      "also": ["Dependency"],
      "text": "O trecho curto, que aparece na estrela e no cartão.",
      "body": ["Parágrafo 1 do texto completo.", "Parágrafo 2."],
      "role": "Student",
      "age": "18–24",
      "country": "Brazil",
      "featured": true
    }
  ]
}
```

- Obrigatórios em cada depoimento: `id` e `text`. O resto é opcional; sem `body` não aparece o botão
  de leitura completa.
- `theme` é o tema principal (define a constelação na página inicial); `also` são temas extras.
  Os nove temas com constelação desenhada estão em `src/shapes.js`; um tema novo também funciona,
  só aparece no arquivo e não no céu.
- `participants` é quantas pessoas participaram, incluindo histórias não publicadas.
- `words` é opcional. Se vier, deve ser calculado no servidor sobre todos os textos recebidos,
  contando quantas pessoas usaram cada palavra, só com palavras usadas por pelo menos 5 pessoas.
  Assim nenhum texto não publicado sai do banco. Se não vier, o site conta as palavras dos textos
  publicados.
- `sample: true` marca textos de exemplo. Os de agora são todos inventados.

## timeline.json

```json
{
  "kinds": [{ "id": "research", "label": "Research", "one": "Research" }],
  "chapters": [
    {
      "id": "2026", "years": "2026", "name": "The stakes go public", "note": "O que mudou para as pessoas.",
      "art": "harf", "tone": "rust", "bg": "#f7ebe3", "themes": ["Trust"], "cta": "share",
      "events": [
        { "date": "2026-09-03", "when": "3 September", "kind": "launch", "title": "GPT-6 Astra", "text": "…" }
      ]
    }
  ]
}
```

- `date` (AAAA-MM-DD) posiciona o evento; `when` é o que aparece escrito.
- `kind` é um dos `kinds`, ou `harf` para eventos do próprio Harf.
- `art` escolhe a ilustração do capítulo (as opções estão em `src/timeline-art.js`). `tone`, `bg`
  e `themes` (links para o arquivo) são opcionais.

## Envio de histórias e pedidos de remoção

O formulário de `share.html` e o pedido de remoção em `privacy.html` mandam para a API desta meta:

```html
<meta name="harf-submit" content="https://api.exemplo.org" />
```

Vazia (como está agora), o site fica em modo de demonstração: o formulário funciona inteiro, mostra o
código de participante no fim e avisa que nada saiu do navegador.

**Nova história**: `POST {harf-submit}/stories`, `multipart/form-data` com:

- `story`: texto JSON como o abaixo;
- `files`: até 5 arquivos (imagem, áudio ou vídeo, até 50 MB cada), repetindo o campo.

```json
{
  "testimony": "Texto da história (mínimo de 20 caracteres, máximo de 20 000)",
  "noticedChange": "I feel more capable with it.",
  "firstNoticed": "Resposta opcional à pergunta de seguimento",
  "prompt": "hidden",
  "participantCode": "HARF-7K2M-QX9D-4TPA",
  "context": {
    "ageRange": "25–34", "gender": "Woman", "countryNow": "Brazil", "countryOfBirth": "Brazil",
    "firstLanguage": "Portuguese", "academicStage": "PhD", "field": "Nursing", "relationship": "Student",
    "mainAiTool": "Claude (Anthropic)", "aiUseFrequency": "About daily", "otherAiTools": ["Perplexity"],
    "aiUseDuration": "1–2 years", "aiUses": ["Writing"], "feelings": ["Curious", "Other"], "feelingOther": "Tired"
  },
  "consents": { "research": true, "review": true, "publish": false, "contact": true, "version": "2026-11-18.v4" },
  "contact": { "email": "pessoa@exemplo.org", "name": "J." },
  "language": "pt-BR"
}
```

Tudo em `context` é opcional (vem `null` ou lista vazia). `participantCode` só vem quando a pessoa
já tem um; `contact` só vem quando ela aceitou ser contatada. A API responde com JSON
`{ "participantCode": "HARF-…" }`, e o site mostra esse código na tela de agradecimento. Se a
resposta não for 2xx, o site mostra "Something went wrong. Please try again." e não perde o texto.

**Pedido de remoção**: `POST {harf-submit}/removals`, JSON:

```json
{ "participantCode": "HARF-7K2M-QX9D-4TPA", "email": "pessoa@exemplo.org", "which": "A história sobre o meu pai" }
```

Os três campos são opcionais, mas o site exige o código ou a descrição.
