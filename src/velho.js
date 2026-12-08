// v8.2.0: "anúncio velho" nos Anúncios. Quem anuncia pode já ter trocado o item
// que oferece. Para os anúncios do topo da lista (no máximo 15 por busca) confere,
// sem login, se a pessoa ainda tem o item MAIS CARO que oferece:
//   GET inventory.roblox.com/v1/users/{userId}/items/Asset/{assetId}/is-owned -> true/false
// Se false, lê o inventário dela no Rolimon's (players/v1/playerassets/{userId}) e
// devolve quantas cópias SEM hold de cada item ela tem; a página procura uma trade
// boa para você com esses itens (ou esconde o anúncio).
//
// Pedidos por busca: até 15 is-owned (guardados 2 h em dados/velhos.json) + até 10
// leituras de inventário (só de quem não tem mais o item), pausa de 700 ms entre
// pedidos. Um "muitos pedidos" (429) encerra a busca na hora. Nada trava a página.
const api = require('api');

const ARQ = 'velhos';
const TTL_H = 2;
const MAX_PARES = 15;
const MAX_INV = 10;
// Leituras de inventário já feitas na busca atual (a página manda o número da busca).
let buscaAtual = '';
let lidosBusca = 0;

function objeto(x) {
  return x && typeof x === 'object' && !Array.isArray(x) ? x : {};
}

// Pausa compartilhada com o Spam e a chegada (api.pausarRede).
async function pausa() {
  await api.pausarRede();
}

// O anúncio é de quem já NÃO tem o item mais caro que oferece (confirmado há menos
// de 2 h, com o inventário lido)? As notificações usam isto para não avisar de um
// anúncio que o painel esconde ou troca. catalogo = D.catalogo.
function ehVelho(store, ad, catalogo) {
  try {
    let melhor = null;
    let mv = -1;
    for (const id of ad[4] || []) {
      const c = catalogo[id];
      if (!c) continue;
      const v = c[3] > 0 ? c[3] : Math.max(c[2], 0);
      if (v > mv) {
        mv = v;
        melhor = String(id);
      }
    }
    if (!melhor || !ad[2]) return false;
    const c = objeto(objeto(lerArq(store)).itens)[ad[2] + ':' + melhor];
    return !!(c && c.own === false && Date.now() - Number(c.em) < TTL_H * 3600000);
  } catch (e) {
    return false;
  }
}

function lerArq(store) {
  let d = null;
  try {
    d = store.ler(ARQ);
  } catch (e) {
    d = null;
  }
  return objeto(d);
}

function guardar(store, k, reg) {
  try {
    const itens = objeto(lerArq(store).itens);
    const lim = Date.now() - TTL_H * 3600000;
    for (const x of Object.keys(itens)) if (Number(itens[x].em) < lim) delete itens[x];
    itens[k] = reg;
    const ks = Object.keys(itens).sort((a, b) => itens[b].em - itens[a].em);
    for (const x of ks.slice(300)) delete itens[x];
    store.gravar(ARQ, { v: 1, itens });
  } catch (e) {
    // sem guardar: confere de novo na próxima busca
  }
}

// pares = [[userId, assetId], ...]. Chama aoResultado({ k, own, inv }) a cada
// pessoa conferida (own: true/false/null; inv: { assetId: cópias sem hold } ou null).
async function verificar(store, pares, aoResultado, busca) {
  const cache = objeto(lerArq(store).itens);
  const lim = Date.now() - TTL_H * 3600000;
  if (String(busca || '') !== buscaAtual) {
    buscaAtual = String(busca || '');
    lidosBusca = 0;
  }
  for (const p of (pares || []).slice(0, MAX_PARES)) {
    const u = String(p[0]);
    const a = String(p[1]);
    if (!/^\d+$/.test(u) || !/^\d+$/.test(a)) continue;
    const k = u + ':' + a;
    const c = cache[k];
    if (c && Number(c.em) >= lim) {
      await aoResultado({ k, own: c.own, inv: c.inv || null, aid: a });
      continue;
    }
    let own = null;
    try {
      await pausa();
      const r = await api.buscarTexto('https://inventory.roblox.com/v1/users/' + u + '/items/Asset/' + a + '/is-owned', 'application/json', 12);
      const t = String(r.texto).trim().toLowerCase();
      own = t === 'true' ? true : t === 'false' ? false : null;
    } catch (e) {
      if (e && e.status === 429) return { parou: true };
      own = null;
    }
    let inv = null;
    if (own === false && lidosBusca < MAX_INV) {
      lidosBusca++;
      try {
        await api.pausarRede('rolimons');
        const r = await api.buscarTexto('https://api.rolimons.com/players/v1/playerassets/' + u, 'application/json', 15);
        const j = JSON.parse(r.texto);
        if (j && j.success && j.playerAssets) {
          const holds = {};
          for (const h of Array.isArray(j.holds) ? j.holds : []) holds[String(h)] = 1;
          inv = {};
          for (const id of Object.keys(j.playerAssets)) {
            const l = Array.isArray(j.playerAssets[id]) ? j.playerAssets[id] : [j.playerAssets[id]];
            const n = l.filter((x) => !holds[String(x)]).length;
            if (n > 0) inv[id] = n;
          }
        }
      } catch (e) {
        if (e && e.status === 429) return { parou: true };
        inv = null;
      }
    }
    if (own !== null && (own === true || inv)) guardar(store, k, { em: Date.now(), own, inv });
    await aoResultado({ k, own, inv, aid: a });
  }
  return { parou: false };
}

module.exports = { verificar, ehVelho };
