// Confere a assinatura Ed25519 que o Discord manda em toda interação.
// Sem isso, o Discord nem aceita salvar a URL do endpoint no Developer Portal
// (ele testa mandando um pedido com assinatura errada e espera 401).
// https://discord.com/developers/docs/interactions/overview#setting-up-an-endpoint-validating-security-request-headers

function hexParaBytes(hex) {
  if (!/^[0-9a-fA-F]*$/.test(hex) || hex.length % 2) return null;
  const b = new Uint8Array(hex.length / 2);
  for (let i = 0; i < b.length; i++) b[i] = parseInt(hex.substr(i * 2, 2), 16);
  return b;
}

let chaveGuardada = { hex: '', chave: null };

async function importarChave(hex) {
  if (chaveGuardada.hex === hex && chaveGuardada.chave) return chaveGuardada.chave;
  const bytes = hexParaBytes(hex);
  if (!bytes || bytes.length !== 32) throw new Error('DISCORD_PUBLIC_KEY inválida');
  let chave;
  try {
    chave = await crypto.subtle.importKey('raw', bytes, { name: 'Ed25519' }, false, ['verify']);
  } catch (e) {
    // Runtimes mais antigos do Workers só conhecem o nome antigo.
    chave = await crypto.subtle.importKey('raw', bytes, { name: 'NODE-ED25519', namedCurve: 'NODE-ED25519' }, false, ['verify']);
  }
  chaveGuardada = { hex, chave };
  return chave;
}

// Devolve true se a assinatura bate. `corpo` = texto cru do pedido.
export async function assinaturaValida(chavePublicaHex, assinaturaHex, timestamp, corpo) {
  if (!chavePublicaHex || !assinaturaHex || !timestamp) return false;
  const assinatura = hexParaBytes(assinaturaHex);
  if (!assinatura || assinatura.length !== 64) return false;
  try {
    const chave = await importarChave(chavePublicaHex.trim());
    const dados = new TextEncoder().encode(timestamp + corpo);
    const alg = chave.algorithm && chave.algorithm.name === 'NODE-ED25519' ? { name: 'NODE-ED25519' } : { name: 'Ed25519' };
    return await crypto.subtle.verify(alg, chave, assinatura, dados);
  } catch (e) {
    console.log('discord: assinatura: ' + e.message);
    return false;
  }
}
