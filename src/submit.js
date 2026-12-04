// Envio dos formulários (história nova, pedido de remoção).
// O endereço da API fica no <head>: <meta name="harf-submit" content="https://api.exemplo.org">.
// Vazio, o site funciona em modo de demonstração: o formulário inteiro funciona, mas nada sai do navegador.
const base = (document.querySelector('meta[name="harf-submit"]')?.content || '').trim().replace(/\/+$/, '');

export const demo = !base;

/** path: 'stories' ou 'removals'. body: FormData (com arquivos) ou texto JSON. */
export async function send(path, body) {
  if (demo) {
    await new Promise((r) => setTimeout(r, 500));
    return { demo: true };
  }
  const json = typeof body === 'string';
  const res = await fetch(`${base}/${path}`, { method: 'POST', body, headers: json ? { 'Content-Type': 'application/json' } : undefined });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json().catch(() => ({}));
}
