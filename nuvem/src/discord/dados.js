// Dados de fora que o bot do Discord usa: Roblox (usuário, avatar, fotos) e
// Rolimon's (anúncios e inventário). O catálogo vem do KV (armazem.lerCatalogo).
//
// Fotos e avatar ficam só na memória do Worker (não gastam gravação no KV).

import { buscarJSON } from '../rolimons.js';

export const URL_ANUNCIOS = 'https://api.rolimons.com/tradeads/v1/getrecentads';

// copiado de src/api.js (buscarUsuario) @ 7c0f7b8, só a ideia: username -> id.
// Devolve { id, nome } ou null (não existe). Erro de rede = exceção.
export async function buscarUsuarioRoblox(username) {
  const resp = await fetch('https://users.roblox.com/v1/usernames/users', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ usernames: [username], excludeBannedUsers: true }),
  });
  if (resp.status !== 200) throw new Error('Roblox HTTP ' + resp.status);
  const j = await resp.json();
  const d = j && Array.isArray(j.data) ? j.data[0] : null;
  return d && d.id ? { id: Number(d.id), nome: String(d.name || username) } : null;
}

// Anúncios recentes do Rolimon's (mesmo envelope que src/api.js espera).
export async function buscarAnuncios() {
  const r = await buscarJSON(URL_ANUNCIOS);
  if (r.status !== 200 || !r.json || r.json.success === false || !Array.isArray(r.json.trade_ads)) {
    throw new Error('anúncios HTTP ' + r.status);
  }
  return r.json.trade_ads;
}

// Inventário pelo playerassets: [{ uaid, id, hold }]. Perfil fechado = erro.
export async function buscarInventario(robloxId) {
  const r = await buscarJSON('https://api.rolimons.com/players/v1/playerassets/' + robloxId);
  const j = r.json;
  if (r.status !== 200 || !j || j.success === false) throw new Error('inventário HTTP ' + r.status);
  if (j.playerPrivacyEnabled) throw new Error('inventário do Roblox está privado');
  const holds = new Set((j.holds || []).map(String));
  const inv = [];
  for (const id of Object.keys(j.playerAssets || {})) {
    for (const uaid of j.playerAssets[id] || []) inv.push({ uaid: String(uaid), id: String(id), hold: holds.has(String(uaid)) });
  }
  return inv;
}

const memFotos = {}; // assetId -> { u, em }
const memAvatar = {}; // userId -> { u, em }
const VALIDADE_MS = 12 * 3600000;

// Fotos 250x250 dos itens: { assetId: url }. Falha = sem foto (o cartão fica só com texto).
export async function buscarFotos(ids) {
  const agora = Date.now();
  const faltando = [...new Set(ids)].filter((id) => !memFotos[id] || agora - memFotos[id].em > VALIDADE_MS);
  for (let i = 0; i < faltando.length; i += 100) {
    const lote = faltando.slice(i, i + 100);
    try {
      const r = await buscarJSON(
        'https://thumbnails.roblox.com/v1/assets?assetIds=' + lote.join(',') + '&returnPolicy=PlaceHolder&size=250x250&format=Png&isCircular=false'
      );
      for (const d of (r.json && r.json.data) || []) {
        if (d.imageUrl && d.state === 'Completed') memFotos[String(d.targetId)] = { u: d.imageUrl, em: agora };
      }
    } catch (e) {
      console.log('discord: fotos: ' + e.message);
    }
  }
  const urls = {};
  for (const id of ids) if (memFotos[id]) urls[id] = memFotos[id].u;
  return urls;
}

// Skin (avatar de corpo inteiro, como o app: /users/avatar, não o headshot).
export async function buscarAvatar(userId) {
  const agora = Date.now();
  const m = memAvatar[userId];
  if (m && agora - m.em < VALIDADE_MS) return m.u;
  try {
    const r = await buscarJSON('https://thumbnails.roblox.com/v1/users/avatar?userIds=' + userId + '&size=420x420&format=Png&isCircular=false');
    const d = r.json && r.json.data && r.json.data[0];
    if (d && d.imageUrl && d.state === 'Completed') {
      memAvatar[userId] = { u: d.imageUrl, em: agora };
      return d.imageUrl;
    }
  } catch (e) {
    console.log('discord: avatar: ' + e.message);
  }
  return m ? m.u : null;
}
