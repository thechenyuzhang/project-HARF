# HARF: Human Agency, Reasoning & Futures

Site estático em HTML, CSS e JavaScript, sem framework. O Vite só junta os arquivos para publicar.

## Ver enquanto edita

- Live Server (VS Code): abra a pasta e acesse `http://127.0.0.1:5500/`.
- Ou: `npm install` e depois `npm run dev`.

Depois de mudar o `<head>`, o cabeçalho ou o rodapé de `index.html`, rode
`python3 scripts/build-pages.py`. Ele copia essas partes para as outras páginas (arquivo, timeline,
compartilhar e privacidade).

## Publicação em harf.media

O workflow de produção roda quando um commit entra na branch `main` de
`thechenyuzhang/project-HARF`. Ele publica o site no aplicativo AWS Amplify que atende
`harf.media` e `www.harf.media`. O pacote de produção inclui o painel dos editores
em `/admin/` e o questionário em `/survey/`, compilados a partir de [legacy/](legacy/).
O banco de dados e as contas de editores continuam no backend existente.

## Compilar o MVP localmente

```sh
npm ci
npm run build      # gera a pasta dist/
npm run preview    # confere dist/ no navegador antes de publicar
```

Publique a pasta `dist/` em qualquer hospedagem de site estático (Netlify, Vercel, Cloudflare Pages,
GitHub Pages, S3). Nas que se ligam ao repositório, o comando de build é `npm run build` e a pasta é
`dist`. Os endereços são todos relativos, então o site funciona tanto na raiz de um domínio quanto
numa subpasta. Os endereços do site antigo (`/share/`, `/archive/`, `/privacy/`, `/about/`) levam
às páginas novas.

## Conteúdo e envio

- Histórias e eventos da Timeline vêm de `data/archive.json` e `data/timeline.json`, que hoje têm
  dados de exemplo. Cada página checa de novo a cada 60 segundos.
- O formulário de compartilhar e o pedido de remoção ficam em modo de prévia (nada é enviado) até
  existir uma API na meta `harf-submit` de `index.html`.
- O formato dos dados e do envio está em [`data/README.md`](data/README.md).
- O contato e as redes do rodapé ainda não têm endereço: ver o comentário no rodapé de `index.html`.
