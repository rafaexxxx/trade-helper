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
      store.gravar(arq || ARQ, { v: 1, itens: objeto(d.itens), tipos: objeto(d.tipos), vistos, erro: d.erro || '' });
    } catch (e) {
      // sem guardar: o 1º visto recomeça na próxima
    }
  }
  return r;
}

// Linha do Diagnóstico: quantos em hold têm data do Roblox, quantos estimados, último erro.
function diagnostico(store, itens, arq) {
  const d = lerArq(store, arq);
  const real = lerReal(store, itens, arq);
  const holds = (itens || []).filter((i) => i.hold);
  const nReal = holds.filter((i) => real[String(i.uaid)]).length;
  return 'hold ' + holds.length + ': ' + nReal + ' com data do Roblox, ' + (holds.length - nReal) + ' estimados (1º visto) · erro da busca: ' + (d.erro || 'nenhum');
}

async function atualizar(store, itens, robloxItens, userId, arq) {
  const ARQ = arq || 'chegadas';
  const d = lerArq(store, ARQ);
  const cache = objeto(d.itens);
  const tipos = objeto(d.tipos);
  const primeiroVisto = objeto(d.vistos);
  let erro = '';
  const atual = lerReal(store, itens, ARQ);
  const falta = (itens || []).filter((i) => !atual[String(i.uaid)]);
  if (!falta.length || !userId) return ler(store, itens, ARQ);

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
    store.gravar(ARQ, { v: 1, itens: cache, tipos, vistos: primeiroVisto, erro: d.erro || '' });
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
    // sem erro e sem achar nada para item que falta = o Roblox não trouxe a data
    let semData = 0;
    for (const i of falta) if (!novo[String(i.uaid)]) semData++;
    store.gravar(ARQ, { v: 1, itens: novo, tipos, vistos: v2, erro: erro || (semData ? semData + ' item(ns) sem data no inventário do Roblox' : '') });
  } catch (e) {
    // sem guardar: busca de novo na próxima abertura
  }
  return ler(store, itens, ARQ);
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
    if (hold) {
      var libera = t + 2 * DIA;
      if (libera > agora) {
        // v8.3: contagem regressiva ("libera em 1d 4h", "libera em 5h 20min", "libera em 40min").
        var min = Math.max(1, Math.ceil((libera - agora) / 60000));
        var dd = Math.floor(min / 1440);
        var hh = Math.floor((min % 1440) / 60);
        var mm = min % 60;
        if (dd >= 1) return 'libera em ' + ap + dd + 'd' + (hh ? ' ' + hh + 'h' : '');
        if (hh >= 1) return 'libera em ' + ap + hh + 'h' + (mm ? ' ' + mm + 'min' : '');
        return 'libera em ' + ap + mm + 'min';
      }
      // estimada e já passou das 48 h, mas o Rolimon's ainda diz hold: não afirma "tem há N dias"
      if (est) return 'em hold';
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

module.exports = { ler, diagnostico, atualizar, agendarHold, limparConta2, css, script };
