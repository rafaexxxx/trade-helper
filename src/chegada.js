// v8.2.0: "tem há N dias" / "libera em 1d 4h" (contagem regressiva, v8.3) na linha de cada item do Perfil.
// A hora em que o item chegou na conta vem do campo `updated` do inventário do
// Roblox (inventory.roblox.com/v2/users/{id}/inventory/{assetTypeId}, sem login).
// A chegada não muda, então fica guardada para sempre por uaid em dados/chegadas.json:
// só item novo gasta pedido. Se algo falhar, a linha simplesmente não aparece.
//
// Pedidos (primeira vez, inventário todo): 1 por assetId para descobrir o tipo
// (economy details, no máximo 25 por abertura; o assetType que o Roblox já deu
// no inventário é aproveitado e não gasta pedido) + 1 página de 100 por tipo
// (até 10 páginas por tipo e 30 no total). Depois disso, só itens novos.
// Pausa de 700 ms entre pedidos. Libera = chegada + 2 dias (veio de trade).
const avaliador = require('avaliador');
const api = require('api');
const cartao = require('cartao');

const ARQ = 'chegadas';
const MAX_TIPOS = 25;
const MAX_PAGINAS = 30;
// v8.18: ordem das fontes da data do hold: Open Cloud (addTime, precisa de chave em
// dados/chaveoc.json = {"chave":"..."}) > página do item no Rolimon's (bc_uaids/bc_updated,
// só item em hold) > `updated` do inventário do Roblox > 1º visto (estimado, com "~").
const MAX_NUVEM_PAGINAS = 5;
const MAX_ROL = 3;
const ROL_REPETE_MS = 6 * 3600000;

// unix em segundos, em ms ou texto de data -> ms (0 = desconhecido).
function msDe(v) {
  if (typeof v === 'number' && isFinite(v) && v > 0) return v > 1e11 ? v : v * 1000;
  if (typeof v === 'string' && v) {
    if (/^\d+(\.\d+)?$/.test(v)) return msDe(Number(v));
    const t = Date.parse(v);
    return isFinite(t) ? t : 0;
  }
  return 0;
}

function msgErro(e) {
  const s = e && e.status ? 'HTTP ' + e.status + ' ' : '';
  return (s + String((e && e.message) || e || 'falhou')).slice(0, 90);
}

// Fonte 1: Open Cloud (sem filtro onlyCollectibles). quer = { uaid: assetId }.
async function buscarNuvem(store, userId, quer) {
  const k = lerArq(store, 'chaveoc').chave;
  if (!k || typeof k !== 'string') return { achados: {}, erro: 'sem chave (dados/chaveoc.json)' };
  const achados = {};
  const porAsset = {};
  let token = '';
  let erro = '';
  for (let p = 0; p < MAX_NUVEM_PAGINAS; p++) {
    await pausa();
    let j;
    try {
      const r = new Request('https://apis.roblox.com/cloud/v2/users/' + userId + '/inventory-items?maxPageSize=100' + (token ? '&pageToken=' + encodeURIComponent(token) : ''));
      r.timeoutInterval = 20;
      r.headers = { Accept: 'application/json', 'x-api-key': k };
      const texto = await r.loadString();
      const st = r.response ? r.response.statusCode : 0;
      if (st !== 200) {
        let m = '';
        try {
          m = String(JSON.parse(texto).message || '');
        } catch (e) {
          m = '';
        }
        erro = 'HTTP ' + st + ' ' + m.slice(0, 70);
        break;
      }
      j = JSON.parse(texto);
    } catch (e) {
      erro = msgErro(e);
      break;
    }
    for (const x of (j && j.inventoryItems) || []) {
      const ad = objeto(x.assetDetails);
      const cd = objeto(ad.collectibleDetails);
      const ms = msDe(x.addTime);
      const a = String(ad.assetId || '');
      if (a) (porAsset[a] = porAsset[a] || []).push(ms);
      for (const u of [ad.instanceId, cd.instanceId, x.instanceId]) {
        if (u != null && quer[String(u)] && ms > 0) achados[String(u)] = ms;
      }
    }
    token = (j && j.nextPageToken) || '';
    if (!token) break;
  }
  // uaid não veio: se só há 1 cópia daquele item, é ela
  for (const u of Object.keys(quer)) {
    const l = porAsset[String(quer[u])];
    if (!achados[u] && l && l.length === 1 && l[0] > 0) achados[u] = l[0];
  }
  return { achados, erro };
}

function objeto(x) {
  return x && typeof x === 'object' && !Array.isArray(x) ? x : {};
}

function lerArq(store, arq) {
  let d = null;
  try {
    d = store.ler(arq || ARQ);
  } catch (e) {
    d = null;
  }
  return objeto(d);
}

// Pausa compartilhada com o Spam e o anúncio velho (api.pausarRede).
async function pausa() {
  await api.pausarRede();
}

// { uaid: ms da chegada } do que o Roblox deu (guardado), só dos itens atuais.
function lerReal(store, itens, arq) {
  const c = objeto(lerArq(store, arq).itens);
  const r = {};
  for (const i of itens || []) {
    const t = Number(c[String(i.uaid)]);
    if (t > 0) r[String(i.uaid)] = t;
  }
  return r;
}

// v8.17.1: chegada de cada item. Roblox (`updated`) quando existe; senão, para o item em
// hold (marcado pelo Rolimon's), a 1ª vez que o app o viu (`vistos`, por uaid; uaid novo = agora).
// A data estimada vem marcada na mesma mapa pela chave "~<uaid>" = 1 (a página mostra "~").
function ler(store, itens, arq) {
  const d = lerArq(store, arq);
  const r = lerReal(store, itens, arq);
  const vistos = objeto(d.vistos);
  let mudou = false;
  for (const i of itens || []) {
    const u = String(i.uaid);
    if (r[u] || !i.hold) continue;
    let v = Number(vistos[u]);
    if (!(v > 0)) {
      v = Date.now();
      vistos[u] = v;
      mudou = true;
    }
    r[u] = v;
    r['~' + u] = 1;
  }
  // poda: uaid que não está mais nos itens (só com a lista carregada)
  if (itens && itens.length) {
    const atuais = {};
    for (const i of itens) atuais[String(i.uaid)] = 1;
    for (const u of Object.keys(vistos)) {
      if (!atuais[u]) {
        delete vistos[u];
        mudou = true;
      }
    }
  }
  if (mudou) {
    try {
      store.gravar(arq || ARQ, Object.assign({}, d, { v: 1, vistos }));
    } catch (e) {
      // sem guardar: o 1º visto recomeça na próxima
    }
  }
  return r;
}

// Linha do Diagnóstico: para cada uaid em hold, de qual fonte veio a data, e o erro de cada fonte.
function diagnostico(store, itens, arq) {
  const d = lerArq(store, arq);
  const real = lerReal(store, itens, arq);
  const fontes = objeto(d.fontes);
  const erros = objeto(d.erros);
  const holds = (itens || []).filter((i) => i.hold);
  const por = holds.map((i) => {
    const u = String(i.uaid);
    return u + '=' + (real[u] ? fontes[u] || 'roblox' : 'estimado');
  });
  const tent = objeto(d.tent);
  const fs = ['opencloud', 'rolimons', 'roblox'].map((f) => f + ': ' + (tent[f] || 'ainda não rodou') + (erros[f] ? ' · erro ' + erros[f] : ''));
  return 'hold ' + holds.length + (por.length ? ' (' + por.join(', ') + ')' : '') + ' · ' + fs.join(' | ') + (d.exc ? ' | exceção: ' + d.exc : '');
}

// Se a busca inteira cair com uma exceção, o Diagnóstico mostra qual.
function registrarErro(store, e, arq) {
  try {
    const d = lerArq(store, arq);
    store.gravar(arq || ARQ, Object.assign({}, d, { v: 1, exc: msgErro(e) }));
  } catch (e2) {
    // sem guardar
  }
}

async function atualizar(store, itens, robloxItens, userId, arq) {
  const ARQ = arq || 'chegadas';
  const d = lerArq(store, ARQ);
  const cache = objeto(d.itens);
  const tipos = objeto(d.tipos);
  const primeiroVisto = objeto(d.vistos);
  const fontes = objeto(d.fontes);
  const erros = Object.assign({}, objeto(d.erros));
  const rolTent = objeto(d.rolTent);
  let erro = '';
  const atual = lerReal(store, itens, ARQ);
  let falta = (itens || []).filter((i) => !atual[String(i.uaid)]);
  if (!falta.length || !userId) return ler(store, itens, ARQ);

  // v8.18.1: ordem para o item em hold: Open Cloud > Roblox por tipo (o mesmo caminho do Teste
  // de hold; os itens em hold vão ANTES dos outros, senão o limite de pedidos (429) esgota
  // antes de chegar neles) > página do Rolimon's. O resto dos itens (sem hold) busca no Roblox.
  const tent = Object.assign({}, objeto(d.tent));
  const achados = {};
  let parar = false;
  let consultas = 0;
  let paginas = 0;
  const v1 = {};
  for (const x of robloxItens || []) {
    if (x && x.assetId != null && /^\d+$/.test(String(x.assetType))) v1[String(x.assetId)] = Number(x.assetType);
  }
  const vistos = {};
  const semData = (i) => !(Number(cache[String(i.uaid)]) > 0) && !achados[String(i.uaid)];
  const holdsFalta = falta.filter((i) => i.hold);
  tent.opencloud = 'não tentado';
  tent.rolimons = 'não tentado';
  tent.roblox = 'não tentado';
  if (holdsFalta.length) {
    const quer = {};
    for (const i of holdsFalta) quer[String(i.uaid)] = String(i.assetId);
    try {
      const n = await buscarNuvem(store, userId, quer);
      erros.opencloud = n.erro || '';
      tent.opencloud = n.erro ? 'tentou, falhou' : 'tentou, achou ' + Object.keys(n.achados).length;
      for (const u of Object.keys(n.achados)) {
        cache[u] = n.achados[u];
        fontes[u] = 'opencloud';
        delete quer[u];
      }
    } catch (e) {
      erros.opencloud = msgErro(e);
      tent.opencloud = 'tentou, falhou';
    }
    // Roblox por tipo, só os itens em hold que ainda não têm data
    await porRoblox(holdsFalta.filter(semData));
    for (const u of Object.keys(quer)) if (achados[u]) delete quer[u];
    const porAsset = {};
    for (const u of Object.keys(quer)) (porAsset[quer[u]] = porAsset[quer[u]] || []).push(u);
    let nRol = 0;
    erros.rolimons = '';
    tent.rolimons = Object.keys(quer).length ? 'não precisou/limite' : 'não precisou';
    let achouRol = 0;
    for (const a of Object.keys(porAsset)) {
      if (nRol >= MAX_ROL) break;
      if (Date.now() - Number(rolTent[a] || 0) < ROL_REPETE_MS) continue;
      nRol++;
      tent.rolimons = 'tentou ' + nRol + ' página(s)';
      rolTent[a] = Date.now();
      try {
        await api.pausarRede('rolimons');
        const r = await api.buscarPaginaItem(a);
        const bc = cartao.extrairVar(r.texto, 'bc_copies_data');
        if (!bc || typeof bc !== 'object') throw new Error('página sem bc_copies_data');
        const us = Array.isArray(bc.bc_uaids) ? bc.bc_uaids : [];
        const up = Array.isArray(bc.bc_updated) ? bc.bc_updated : [];
        for (let k = 0; k < us.length; k++) {
          const lista = Array.isArray(us[k]) ? us[k] : [us[k]];
          for (let m = 0; m < lista.length; m++) {
            const u = String(lista[m]);
            if (porAsset[a].indexOf(u) < 0) continue;
            const ms = msDe(Array.isArray(up[k]) ? up[k][m] : up[k]);
            if (ms > 0) {
              cache[u] = ms;
              fontes[u] = 'rolimons';
              achouRol++;
              tent.rolimons = 'tentou ' + nRol + ' página(s), achou ' + achouRol;
            }
          }
        }
      } catch (e) {
        erros.rolimons = a + ': ' + msgErro(e);
      }
    }
    try {
      store.gravar(ARQ, Object.assign({}, d, { v: 1, itens: cache, tipos, vistos: primeiroVisto, fontes, erros, rolTent, tent }));
    } catch (e) {
      // sem guardar: busca de novo
    }
  }

  // Os demais itens (sem hold, ou que ainda faltam): Roblox por tipo.
  await porRoblox(falta.filter((i) => !i.hold && semData(i)));
  tent.roblox = (paginas || consultas ? paginas + ' pág., ' + consultas + ' consulta(s) de tipo, achou ' + Object.keys(achados).length : 'não precisou') + (parar ? ', parou por 429' : '');
  falta = falta.filter(semData);

  // 3. guarda (só os uaids que ainda existem + os novos)
  try {
    const novo = {};
    for (const i of itens) {
      const u = String(i.uaid);
      const t = Number(cache[u]) || achados[u];
      if (t > 0) novo[u] = t;
    }
    const v2 = {};
    for (const i of itens) {
      const u = String(i.uaid);
      if (primeiroVisto[u] && !novo[u]) v2[u] = primeiroVisto[u];
    }
    const f2 = {};
    for (const u of Object.keys(novo)) f2[u] = achados[u] && !cache[u] ? 'roblox' : fontes[u] || 'roblox';
    // sem erro e sem achar nada para item que falta = o Roblox não trouxe a data
    erros.roblox = erro || (falta.length ? falta.length + ' item(ns) sem data no inventário do Roblox' : '');
    store.gravar(ARQ, Object.assign({}, d, { v: 1, itens: novo, tipos, vistos: v2, fontes: f2, erros, rolTent, tent, exc: '' }));
  } catch (e) {
    // sem guardar: busca de novo na próxima abertura
  }
  return ler(store, itens, ARQ);

  // 1+2 (função): tipo de cada assetId da lista e páginas do inventário por tipo
  async function porRoblox(lista) {
  const porTipo = {};
  for (const i of lista) {
    const a = String(i.assetId);
    let t = tipos[a] || v1[a] || 0;
    if (!t && !vistos[a] && consultas < MAX_TIPOS && !parar) {
      vistos[a] = true;
      await pausa();
      consultas++;
      try {
        const r = await api.buscarTexto('https://economy.roblox.com/v2/assets/' + encodeURIComponent(a) + '/details', 'application/json', 12);
        t = Number(JSON.parse(r.texto).AssetTypeId) || 0;
      } catch (e) {
        if (e && e.status === 429) parar = true;
        erro = 'tipo ' + a + ': ' + ((e && (e.status || e.message)) || 'falhou');
        t = 0;
      }
    }
    if (t) {
      tipos[a] = t;
      (porTipo[t] = porTipo[t] || {})[String(i.uaid)] = 1;
    }
  }

  // O tipo de cada assetId fica guardado já (não repete a consulta mesmo que a
  // busca das páginas pare no meio).
  try {
    store.gravar(ARQ, Object.assign({}, d, { v: 1, itens: cache, tipos, vistos: primeiroVisto, fontes, erros, rolTent, tent }));
  } catch (e) {
    // sem guardar: consulta de novo
  }

  // 2. páginas do inventário de cada tipo, até achar todos os uaids
  for (const t of Object.keys(porTipo)) {
    if (parar || paginas >= MAX_PAGINAS) break;
    const quer = porTipo[t];
    let restam = Object.keys(quer).length;
    let cursor = '';
    let dessa = 0;
    do {
      await pausa();
      paginas++;
      dessa++;
      let j;
      try {
        const r = await api.buscarTexto(
          'https://inventory.roblox.com/v2/users/' + userId + '/inventory/' + t + '?limit=100&sortOrder=Desc' + (cursor ? '&cursor=' + encodeURIComponent(cursor) : ''),
          'application/json',
          20
        );
        j = JSON.parse(r.texto);
      } catch (e) {
        if (e && e.status === 429) parar = true;
        erro = 'inventário tipo ' + t + ': ' + ((e && (e.status || e.message)) || 'falhou');
        break;
      }
      for (const x of (j && j.data) || []) {
        const u = String(x.userAssetId);
        if (quer[u] && !achados[u]) {
          const ms = Date.parse(x.updated);
          if (isFinite(ms) && ms > 0) {
            achados[u] = ms;
            restam--;
          }
        }
      }
      cursor = restam > 0 && j && j.nextPageCursor ? j.nextPageCursor : '';
    } while (cursor && dessa < 10 && paginas < MAX_PAGINAS && !parar);
  }

  }
}

// v8.10: aviso "saiu do hold". Para cada item seu em hold com a chegada conhecida,
// agenda uma notificação local para a hora de liberar (chegada + 2 dias).
// O identificador é fixo por uaid ("hold-<uaid>"): agendar de novo substitui.
// As pendentes de itens que saíram do inventário (ou já não estão em hold) saem.
// Com as notificações desligadas no config.js, tira todas as pendentes de hold.
// Não gasta rede: usa só o que já está guardado (ler) ou o mapa recém-buscado.
const DIA_MS = 86400000;
// v8.14.0: a conta 2 saiu. Esta limpeza roda uma vez em quem a tinha salva: apaga o
// arquivo chegadas2.json e tira as notificações pendentes "hold2-<uaid>".
async function limparConta2(store) {
  try {
    store.apagar('chegadas2');
  } catch (e) {
    // sem arquivo: nada a apagar
  }
  if (typeof Notification === 'undefined') return;
  try {
    const pend = await Notification.allPending();
    const tirar = (pend || []).map((n) => (n && n.identifier ? String(n.identifier) : '')).filter((id) => id.indexOf('hold2-') === 0);
    if (tirar.length) Notification.removePending(tirar);
  } catch (e) {
    // fica a pendente velha: o aviso só chegaria à toa
  }
}

// v8.16: se a hora cai no silêncio (SILENCIO_INICIO_H..SILENCIO_FIM_H), o aviso
// vai para o fim do silêncio (SILENCIO_FIM_H) daquele dia, ou do dia seguinte
// quando o silêncio atravessa a meia-noite e a hora está antes dela.
function depoisDoSilencio(ms, cfg) {
  const ini = cfg && cfg.SILENCIO_INICIO_H;
  const fim = cfg && cfg.SILENCIO_FIM_H;
  if (typeof ini !== 'number' || typeof fim !== 'number' || ini === fim) return ms;
  const d = new Date(ms);
  const h = d.getHours();
  const dentro = ini < fim ? h >= ini && h < fim : h >= ini || h < fim;
  if (!dentro) return ms;
  const r = new Date(ms);
  r.setHours(fim, 0, 0, 0);
  if (ini > fim && h >= ini) r.setDate(r.getDate() + 1);
  return r.getTime();
}

async function agendarHold(cfg, itens, mapa, prefixo) {
  const PREFIXO = prefixo || 'hold-';
  if (typeof Notification === 'undefined') return 'Notification indisponível';
  const ligadas = !!(cfg && cfg.NOTIFICACOES_LIGADAS);
  const agora = Date.now();
  const quer = {};
  if (ligadas) {
    for (const i of itens || []) {
      const t = Number((mapa || {})[String(i.uaid)]);
      if (!i.hold || !(t > 0)) continue;
      const libera = t + 2 * DIA_MS;
      if (libera > agora + 60000) quer[PREFIXO + i.uaid] = { i, libera };
    }
  }
  let pend = [];
  try {
    pend = await Notification.allPending();
  } catch (e) {
    pend = [];
  }
  const tirar = [];
  for (const n of pend || []) {
    const id = n && n.identifier ? String(n.identifier) : '';
    if (id.indexOf(PREFIXO) === 0 && !quer[id]) tirar.push(id);
  }
  if (tirar.length) {
    try {
      Notification.removePending(tirar);
    } catch (e) {
      // fica a pendente velha: o aviso só chega à toa
    }
  }
  let n = 0;
  for (const id of Object.keys(quer)) {
    // Já agendada com o mesmo id: agenda de novo (substitui, a hora pode ter mudado).
    const q = quer[id];
    try {
      const x = new Notification();
      x.identifier = id;
      x.threadIdentifier = 'trade-helper-hold';
      x.title = 'Trade Helper';
      x.body = '🔓 ' + q.i.nome + ' saiu do hold: já dá pra trocar';
      x.userInfo = { aba: 'inv' };
      try {
        x.openURL = 'scriptable:///run/' + encodeURIComponent(Script.name()) + '?aba=inv';
      } catch (e) {
        // sem openURL: o toque segue o padrão do Scriptable
      }
      x.setTriggerDate(new Date(depoisDoSilencio(q.libera, cfg)));
      await x.schedule();
      n++;
    } catch (e) {
      // sem agendar este: tenta na próxima vez
    }
  }
  return n + ' agendados, ' + tirar.length + ' tirados' + (ligadas ? '' : ' (desligadas)');
}

function css() {
  return `
/* ===== v8.2: chegada do item no Perfil (lilás do G1) ===== */
/* v8.9.0: o lugar (.vit-ch) já vem no cartão; o estilo fica em html-css.js (M1). */
.s1.rap{background:var(--rap);color:var(--on-status)}
/* v8.15 (K1): o hold tem cor própria (--hold, lilás); o RAP fica com --rap. */
.s1.hold{background:var(--hold);color:var(--on-hold,var(--on-status))}
/* v8.10 (protótipo L1): "liberou" no canto da foto por 24 h depois do hold, no
   lugar do cadeado, no lilás do hold (o disparo é verde). */
.vit-lib{display:inline-flex;align-items:center;gap:3px;height:20px;padding:0 7px 0 5px;border-radius:999px;background:var(--hold);color:var(--on-hold,var(--on-status));font-size:11px;font-weight:700;line-height:1;white-space:nowrap;box-shadow:0 0 0 2px var(--card)}
.vit-lib svg{width:12px;height:12px;flex:none}
/* v8.2: faixa "Trocou o item" do anúncio velho (Anúncios). */
.an-velho{display:block;margin:6px 0 2px;padding:4px 8px;border-radius:4px;background:transparent;border:1px solid var(--sub);color:var(--fg);font-size:12.5px;font-weight:800;line-height:1.25;text-align:left}
`;
}

// Roda no WebView. INI = { uaid: ms } guardado; PONTE = endereço da ponte.
function paginaChegada(PONTE, INI) {
  var MAP = INI || {};
  var DIA = 86400000;
  function texto(t, hold, est) {
    var agora = Date.now();
    var ap = est ? '~' : '';
    if (hold && (est || t + 2 * DIA > agora)) {
      // v8.18: "hold · tem há 45min", "hold · tem há 5h", "hold · tem há 1d 3h" (tempo desde a chegada).
      // Passou de 2 dias (data do Roblox/Rolimon's): o "hold" some e vale o texto normal abaixo.
      var min = Math.max(1, Math.floor((agora - t) / 60000));
      var dd = Math.floor(min / 1440);
      var hh = Math.floor((min % 1440) / 60);
      if (dd >= 1) return 'hold · tem há ' + ap + dd + 'd' + (hh ? ' ' + hh + 'h' : '');
      if (hh >= 1) return 'hold · tem há ' + ap + hh + 'h';
      return 'hold · tem há ' + ap + min + 'min';
    }
    var n = Math.floor((agora - t) / DIA);
    if (n < 1) return 'chegou hoje';
    return 'tem há ' + n + (n === 1 ? ' dia' : ' dias');
  }
  // v8.10 (L1): selo "liberou" (cadeado aberto) nas 24 h depois de sair do hold.
  var LIB = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 11h14v10H5zM8 11V7.5a4 4 0 0 1 7.7-1.5"/></svg>liberou';
  function selo(it, t) {
    var agora = Date.now();
    var libera = t + 2 * DIA;
    var quer = !it.classList.contains('h') && agora >= libera && agora < libera + DIA;
    var ft = it.querySelector('.vit-ft');
    if (!ft) return;
    var el = ft.querySelector('.vit-lib');
    if (!quer) {
      if (el) el.parentNode.removeChild(el);
      return;
    }
    if (el) return;
    var tags = ft.querySelector('.vit-tags');
    if (!tags) {
      tags = document.createElement('span');
      tags.className = 'vit-tags';
      ft.appendChild(tags);
    }
    el = document.createElement('span');
    el.className = 'vit-lib';
    el.innerHTML = LIB;
    tags.insertBefore(el, tags.firstChild);
  }
  function aplicar() {
    try {
      var its = document.querySelectorAll('#inv-1 .item.vit[data-uaid]');
      for (var k = 0; k < its.length; k++) {
        var it = its[k];
        var t = MAP[it.getAttribute('data-uaid')];
        var emHold = it.classList.contains('h');
        // v8.16.1: sem a data de chegada, o item em hold nunca fica vazio ("em hold").
        if (!t && !emHold) continue;
        var est = !!MAP['~' + it.getAttribute('data-uaid')];
        if (t && !est) selo(it, t);
        var tx = t ? texto(t, emHold, est) : 'em hold';
        var el = it.querySelector('.vit-ch');
        if (!el) {
          el = document.createElement('span');
          el.className = 'vit-ch';
          (it.querySelector('.vit-in') || it).appendChild(el);
        }
        if (el.textContent !== tx) el.textContent = tx;
      }
    } catch (e) {}
  }
  window.receberChegadas = function (m) {
    for (var k in MAP) if (k.charAt(0) === '~' && !(m && m[k])) delete MAP[k];
    for (var u in m || {}) MAP[u] = m[u];
    aplicar();
  };
  var espera = null;
  function depois() {
    clearTimeout(espera);
    espera = setTimeout(aplicar, 200);
  }
  try {
    var alvo = document.getElementById('inv-1');
    if (alvo && window.MutationObserver) new MutationObserver(depois).observe(alvo, { childList: true, subtree: true });
  } catch (e) {}
  aplicar();
  // A contagem regressiva anda a cada minuto.
  setInterval(aplicar, 60000);
  // Pede os itens que faltam um pouco depois da abertura (não atrapalha o painel).
  setTimeout(function () {
    try {
      var f = document.createElement('iframe');
      f.style.display = 'none';
      f.src = PONTE + 'chegada?t=' + Date.now();
      document.body.appendChild(f);
      setTimeout(function () { if (f.parentNode) f.parentNode.removeChild(f); }, 5000);
    } catch (e) {}
  }, 3000);
}

function script(mapa) {
  return (
    '<script>\ntry { (' + paginaChegada.toString() + ')(' + avaliador.serializar(avaliador.PONTE) + ', ' + avaliador.serializar(mapa || {}) + '); } catch (e) {}\n</script>'
  );
}

module.exports = { ler, diagnostico, registrarErro, atualizar, agendarHold, limparConta2, css, script };
