# HARF · Human Agency, Reasoning & Futures

What changes in a person's judgment when AI enters a decision? HARF presents edited accounts alongside a timeline. Even a small formatting choice matters here. If someone shares only the month of an experience, displaying January 1 would quietly add a fact they never supplied.

![A month-only story retains its original precision and publicly approved credit.](docs/project-overview.png)

## Follow a contribution through the reader

| Boundary | What the reader does | Inspect |
| --- | --- | --- |
| Selection | Reads approved excerpts in pages of 100 and removes duplicate IDs. | [Public archive](src/public-archive.js) |
| Context | Shows a reflection only with a visible parent story. | [Archive examples](test/public-archive.test.js) |
| Attribution | Uses the credit carried by the public record and keeps the available date precision. | [Submission checks](test/submissions.test.js) |

The local archive tests run with a stand-in for the data service. A working renderer cannot establish whether an editorial decision or withdrawal actually took place. Use fictional examples when reporting issues, and keep participant details out of test fixtures.

<details>
<summary>Review the static site locally</summary>

## Local review

With Node 22, run `npm ci`, `npm test` and `npm run build` from the repository root. Run `npm run preview` to inspect the static output. A successful build does not verify a live submission, removal request or editorial decision. Those require a configured test environment. The [timeline notes](data/README.md) explain how to edit its data.

The current site uses HTML, CSS and browser JavaScript. The [legacy application](legacy/) also supplies the production editor and survey. Publication and backend settings are separate from local validation. The original maintenance guide follows in Portuguese.

</details>

<details>
<summary>Guia de manutenção em português</summary>

## Guia de manutenção

Site estático em HTML, CSS e JavaScript, sem framework. O Vite só junta os arquivos para publicar.

### Ver enquanto edita

Use Node 22. Rode `npm ci` e `npm run dev` na raiz.

O arquivo, o envio de histórias e os pedidos de remoção usam a configuração pública
do Amplify em `legacy/amplify_outputs.json`. Para apontar uma cópia local ao mesmo
backend de produção, prepare as dependências com `npm --prefix legacy ci` e use
`AWS_PROFILE=chenyu npm --prefix legacy run backend:outputs` com acesso à conta do projeto.
Para testar gravações, use a configuração de um ambiente de testes.

Depois de mudar o `<head>`, o cabeçalho ou o rodapé de `index.html`, rode
`python3 scripts/build-pages.py`. Ele copia essas partes para as outras páginas (arquivo, timeline,
compartilhar e privacidade).

### Publicação em harf.media

O workflow de produção roda quando um commit entra na branch `main` de
`thechenyuzhang/project-HARF`. Ele publica o site no aplicativo AWS Amplify que atende
`harf.media` e `www.harf.media`. O pacote de produção inclui o painel dos editores
em `/admin/` e o questionário em `/survey/`, compilados a partir de [legacy/](legacy/).
O banco de dados e as contas de editores continuam no backend existente.

### Compilar o MVP localmente

```sh
npm ci
npm test
npm run build      # gera a pasta dist/
npm run preview    # confere dist/ no navegador antes de publicar
```

Publique a pasta `dist/` em qualquer hospedagem de site estático (Netlify, Vercel, Cloudflare Pages,
GitHub Pages, S3). Nas que se ligam ao repositório, o comando de build é `npm run build` e a pasta é
`dist`. Os endereços são todos relativos, então o site funciona tanto na raiz de um domínio quanto
numa subpasta. Os endereços do site antigo (`/share/`, `/archive/`, `/privacy/`, `/about/`) levam
às páginas novas.

### Conteúdo e envio

- A página inicial e o arquivo leem os trechos publicados pelos editores no mesmo banco do site anterior. Registros marcados como fictícios ficam fora da exibição. Histórias reais já publicadas mantêm seus identificadores e créditos.
- Novas contribuições chegam à fila privada de revisão. Pedidos de retirada chegam ao painel dos editores. A pessoa recebe confirmação após a resposta do servidor.
- Os eventos da Timeline vêm de `data/timeline.json`. Veja os detalhes em [`data/README.md`](data/README.md).
- O contato e as redes do rodapé ainda não têm endereço: ver o comentário no rodapé de `index.html`.

</details>
