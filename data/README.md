# Dados do site

## Arquivo e contribuições

A página inicial e o arquivo consultam o modelo público `Excerpt` pelo AWS Amplify. Cada registro traz o trecho aprovado para publicação e pode incluir o texto completo editado, os temas, a data, um crédito e uma indicação de destaque. Uma reflexão publicada aponta para a história original por `parentId`. O identificador do trecho é o mesmo que os editores já usam no site anterior.

A publicação do site usa a configuração de cliente da própria branch do Amplify. Os textos privados, contatos e consentimentos continuam no banco existente. Atualizar o site não exige exportar nem importar novamente os registros do arquivo.

O formulário envia a contribuição à operação `submitTestimony`. O servidor devolve o código de participante depois de gravar o depoimento. Na versão 2026-12-13.v5, se a pessoa escolher a publicação imediata, a mesma transação grava o texto público em Excerpt. Sem essa escolha, o relato permanece privado. As versões anteriores mantêm as condições originais. O pedido de retirada usa `requestWithdrawal`, que registra a solicitação para os editores.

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
