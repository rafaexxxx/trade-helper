// v8.2.0: "chegou há N dias" na linha de cada item do Perfil (item em hold fica só com o cadeado, sem texto de tempo desde a v8.18.2).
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
/* ===== v8.2: chegada do item no Perfil (lilás do G1) ===== */
/* v8.9.0: o lugar (.vit-ch) já vem no cartão; o estilo fica em html-css.js (M1). */
.s1.rap{background:var(--rap);color:var(--on-status)}
/* v8.15 (K1): o hold tem cor própria (--hold, lilás); o RAP fica com --rap. */
.s1.hold{background:var(--hold);color:var(--on-hold,var(--on-status))}
/* v8.10 (protótipo L1): "liberou" no canto da foto por 24 h depois do hold, no
   lugar do cadeado, no lilás do hold (o disparo é verde). */
/* v8.29 (Mosaico P2): pílula cheia um pouco maior, traço do cadeado mais grosso. */
.vit-lib{display:inline-flex;align-items:center;gap:4px;height:22px;padding:0 9px 0 6px;border-radius:999px;background:var(--hold);color:var(--on-hold,var(--on-status));font-size:12px;font-weight:800;line-height:1;white-space:nowrap;box-shadow:0 0 0 2px var(--card)}
.vit-lib svg{width:13px;height:13px;flex:none;stroke-width:2.6}
/* v8.29: "chegou há N dias" em lilás forte, com um ponto na frente. */
#inv-1 .vit-in>.vit-ch:not(:empty){color:var(--hold);font-size:12px;font-weight:800}
#inv-1 .vit-in>.vit-ch:not(:empty)::before{content:"";display:inline-block;width:7px;height:7px;margin-right:5px;border-radius:50%;background:currentColor;vertical-align:1px}
/* v8.2: faixa "Trocou o item" do anúncio velho (Anúncios). v8.29: bloco do mosaico com ponto rosa. */
.an-velho{display:flex;align-items:center;gap:8px;margin:6px 0 2px;padding:9px 12px;border-radius:14px;background:var(--card2);border:0;color:var(--fg);font-size:13px;font-weight:800;line-height:1.25;text-align:left}
.an-velho::before{content:"";display:inline-block;flex:none;margin-right:2px;vertical-align:0;width:10px;height:10px;border-radius:50%;background:var(--neg)}
`;
}

// Roda no WebView. INI = { uaid: ms } guardado; PONTE = endereço da ponte.
function paginaChegada(PONTE, INI) {
  var MAP = INI || {};
  var DIA = 86400000;
  function texto(t, hold) {
    var agora = Date.now();
    if (hold) {
      var libera = t + 2 * DIA;
      if (libera > agora) {
        // v8.3: contagem regressiva ("libera em 1d 4h", "libera em 5h 20min", "libera em 40min").
        var min = Math.max(1, Math.ceil((libera - agora) / 60000));
        var dd = Math.floor(min / 1440);
        var hh = Math.floor((min % 1440) / 60);
        var mm = min % 60;
        if (dd >= 1) return 'libera em ' + dd + 'd' + (hh ? ' ' + hh + 'h' : '');
        if (hh >= 1) return 'libera em ' + hh + 'h' + (mm ? ' ' + mm + 'min' : '');
        return 'libera em ' + mm + 'min';
      }
    }
    var n = Math.floor((agora - t) / DIA);
    if (n < 1) return 'chegou hoje';
    return 'chegou há ' + n + (n === 1 ? ' dia' : ' dias');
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
        if (!t) continue;
        selo(it, t);
        // v8.18.2: item em hold fica só com o cadeado (sem texto de tempo).
        var tx = it.classList.contains('h') ? '' : texto(t, false);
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

module.exports = { ler, atualizar, agendarHold, limparConta2, css, script };
