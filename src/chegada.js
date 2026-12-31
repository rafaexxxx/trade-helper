// Quando cada item chegou: serve para o tempo do hold (Itens e ficha) e o aviso de saída do hold.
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

const ARQ = 'chegadas';
const MAX_TIPOS = 25;
const MAX_PAGINAS = 30;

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

// { uaid: ms da chegada } do que está guardado, só dos itens atuais.
function ler(store, itens, arq) {
  const c = objeto(lerArq(store, arq).itens);
  const r = {};
  for (const i of itens || []) {
    const t = Number(c[String(i.uaid)]);
    if (t > 0) r[String(i.uaid)] = t;
  }
  return r;
}

async function atualizar(store, itens, robloxItens, userId, arq) {
  const ARQ = arq || 'chegadas';
  const d = lerArq(store, ARQ);
  const cache = objeto(d.itens);
  const tipos = objeto(d.tipos);
  const atual = ler(store, itens, ARQ);
  const falta = (itens || []).filter((i) => !atual[String(i.uaid)]);
  if (!falta.length || !userId) return atual;

  const v1 = {};
  for (const x of robloxItens || []) {
    if (x && x.assetId != null && /^\d+$/.test(String(x.assetType))) v1[String(x.assetId)] = Number(x.assetType);
  }

  // 1. tipo de cada assetId que falta
  const porTipo = {};
  let consultas = 0;
  let parar = false;
  const vistos = {};
  for (const i of falta) {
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
    store.gravar(ARQ, { v: 1, itens: cache, tipos });
  } catch (e) {
    // sem guardar: consulta de novo
  }

  // 2. páginas do inventário de cada tipo, até achar todos os uaids
  const achados = {};
  let paginas = 0;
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

  // 3. guarda (só os uaids que ainda existem + os novos)
  try {
    const novo = {};
    for (const i of itens) {
      const u = String(i.uaid);
      const t = Number(cache[u]) || achados[u];
      if (t > 0) novo[u] = t;
    }
    store.gravar(ARQ, { v: 1, itens: novo, tipos });
  } catch (e) {
    // sem guardar: busca de novo na próxima abertura
  }
  const r = {};
  for (const i of itens) {
    const u = String(i.uaid);
    const t = Number(cache[u]) || achados[u];
    if (t > 0) r[u] = t;
  }
  return r;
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

// noWidget = true: a lista do widget pode estar sem um item recém-chegado (o inventário do
// Roblox salvo vale 6 h), então o aviso de item que não está na lista fica agendado.
async function agendarHold(cfg, itens, mapa, noWidget) {
  const PREFIXO = 'hold-';
  if (typeof Notification === 'undefined') return 'Notification indisponível';
  const ligadas = !!(cfg && cfg.NOTIFICACOES_LIGADAS);
  const agora = Date.now();
  const quer = {};
  const ficam = {}; // já liberou, mas o aviso espera o silêncio acabar: não tirar
  const naLista = {};
  if (ligadas) {
    for (const i of itens || []) {
      naLista[PREFIXO + i.uaid] = 1;
      const t = Number((mapa || {})[String(i.uaid)]);
      if (!(t > 0)) continue;
      const libera = t + 2 * DIA_MS;
      if (i.hold && libera > agora + 60000) quer[PREFIXO + i.uaid] = { i, libera };
      else if (libera <= agora + 60000 && depoisDoSilencio(libera, cfg) > agora) ficam[PREFIXO + i.uaid] = 1;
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
    if (id.indexOf(PREFIXO) !== 0 || quer[id] || ficam[id]) continue;
    if (noWidget && ligadas && !naLista[id]) continue;
    tirar.push(id);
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
      // O toque abre a ficha do item que saiu do hold (painel.js lê "item").
      x.userInfo = { aba: 'inv', item: String(q.i.assetId) };
      try {
        x.openURL = 'scriptable:///run/' + encodeURIComponent(Script.name()) + '?aba=inv&item=' + encodeURIComponent(String(q.i.assetId));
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
.s1.rap{background:var(--rap);color:var(--on-status)}
/* v8.15 (K1): o hold tem cor própria (--hold, lilás); o RAP fica com --rap. */
.s1.hold{background:var(--hold);color:var(--on-hold,var(--on-status))}
/* v8.2: faixa "Trocou o item" do anúncio velho (Anúncios). v8.29: bloco do mosaico com ponto rosa. */
.an-velho{display:flex;align-items:center;gap:8px;margin:6px 0 2px;padding:9px 12px;border-radius:14px;background:var(--card2);border:0;color:var(--fg);font-size:13px;font-weight:800;line-height:1.25;text-align:left}
.an-velho::before{content:"";display:inline-block;flex:none;margin-right:2px;vertical-align:0;width:10px;height:10px;border-radius:50%;background:var(--neg)}
`;
}

// Roda no WebView. INI = { uaid: ms } guardado; PONTE = endereço da ponte.
function paginaChegada(PONTE, INI) {
  var MAP = INI || {};
  // Quando o item chegou: o tempo do hold em Itens e na ficha (html-inventario.js, falta).
  window.thChegada = function (uaid) { return MAP[uaid]; };
  window.receberChegadas = function (m) {
    for (var u in m || {}) MAP[u] = m[u];
    if (window.thItensMudou) window.thItensMudou();
  };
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

module.exports = { ler, atualizar, agendarHold, limparConta2, css, script };
