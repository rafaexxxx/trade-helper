// v8.7.0: aviso de item disparando (só os itens do SEU inventário, sem os
// desmarcados em "Meus itens"). Um item "dispara" quando, desde a leitura
// anterior:
//  - o RAP subiu 40% ou mais em 24 h (retrato do catálogo de ~24 h atrás);
//  - o value do Rolimon's SUBIU;
//  - virou projected;
//  - a demanda SUBIU de nível.
// Só subida. A primeira leitura de um item só registra (não dispara por value,
// projected nem demanda). Cada disparo vale 24 h e some. Roda quando o widget
// atualiza (notificacoes.verificar) e quando o painel abre; o aviso na
// notificação sai uma vez só por disparo (marca "av" no arquivo).
// Arquivo dados/disparos.json: { v: 1, vistos: { assetId: { v, d, p, r } },
// ativos: { assetId: { nome, motivos: { motivo: { em, pct, av } } } } }.
const hist = require('historico');
const anuncios = require('anuncios');

const ARQ = 'disparos';
const RAP_MIN_PCT = 40;
const VALE_MS = 24 * 3600000;
// Do mais importante para o menos: é o motivo que aparece no selo e na notificação.
// v8.16: 'queda' (RAP caiu forte em 24 h) e 'valuecaiu' (value caiu) só avisam na
// notificação; não geram selo verde na tela (SO_AVISO).
const ORDEM = ['projected', 'rap', 'queda', 'value', 'valuecaiu', 'demanda'];
const SO_AVISO = { queda: 1, valuecaiu: 1 };

function objeto(x) {
  return x && typeof x === 'object' && !Array.isArray(x) ? x : {};
}

function ler(store) {
  const d = objeto(store.ler(ARQ));
  return { v: 1, vistos: objeto(d.vistos), ativos: objeto(d.ativos) };
}

// Tira o que passou de 24 h.
function expirar(est, agora) {
  for (const id of Object.keys(est.ativos)) {
    const a = objeto(est.ativos[id]);
    const ms = objeto(a.motivos);
    for (const m of Object.keys(ms)) if (!(agora - ms[m].em < VALE_MS)) delete ms[m];
    if (Object.keys(ms).length) est.ativos[id] = { nome: a.nome, motivos: ms };
    else delete est.ativos[id];
  }
}

// Os disparos que valem agora, só dos itens que você tem e não desmarcou.
function visiveis(est, ids) {
  const r = {};
  for (const id of Object.keys(est.ativos)) if (ids[id]) r[id] = est.ativos[id];
  return r;
}

// o = { store, dados, itens, dirDados, agora }. Retorna { id: { nome, motivos } }.
function atualizar(o) {
  const store = o.store;
  const est = ler(store);
  expirar(est, o.agora);
  let ocultos = {};
  try {
    ocultos = anuncios.ocultosDe(store, o.dados.usuario.id);
  } catch (e) {
    // sem o arquivo: todos os itens contam
  }
  const mostrados = {};
  const porId = {};
  for (const i of o.itens) {
    const id = String(i.assetId);
    if (ocultos[id] || porId[id]) continue;
    porId[id] = i;
    mostrados[id] = 1;
  }
  // Com os values de um cache antigo, a leitura poderia "subir" por engano: só mostra o que já existe.
  if (o.dados.origem && o.dados.origem.values === 'cache-antigo') return visiveis(est, mostrados);

  let base = null;
  try {
    base = hist.baseCatalogo24h(o.dirDados, o.agora);
  } catch (e) {
    // sem a base de 24 h: a regra do RAP fica de fora
  }
  const itensBase = base && base.itens ? base.itens : null;
  const cfg = o.cfg || {};
  const rapAlta = cfg.DISPARO_RAP_ALTA_PCT > 0 ? cfg.DISPARO_RAP_ALTA_PCT : RAP_MIN_PCT;
  const rapQueda = cfg.DISPARO_RAP_QUEDA_PCT > 0 ? cfg.DISPARO_RAP_QUEDA_PCT : RAP_MIN_PCT;
  const vistosNovo = {};
  for (const id of Object.keys(porId)) {
    const i = porId[id];
    const antes = est.vistos[id] || null;
    const b = itensBase && Array.isArray(itensBase[id]) ? itensBase[id][0] : null;
    const rap24 = b > 0 && i.rap > 0 ? ((i.rap - b) / b) * 100 : null;
    const subiuRap = rap24 != null && rap24 >= rapAlta;
    const caiuRap = rap24 != null && rap24 <= -rapQueda;
    const motivos = [];
    // O RAP só dispara na virada (senão repetiria a cada 24 h enquanto segue alto).
    if (subiuRap && !(antes && antes.r)) motivos.push(['rap', rap24]);
    // v8.16: queda forte do RAP (mesma regra da virada) e value que caiu: só aviso.
    if (caiuRap && !(antes && antes.q)) motivos.push(['queda', rap24]);
    // O que deixou de ser verdade não espera as 24 h: sem isto, item que já não é projected
    // (ou cujo value subiu e depois caiu) seguia com o selo antigo.
    const ativo = est.ativos[id] ? est.ativos[id].motivos : null;
    if (ativo) {
      if (!i.projected) delete ativo.projected;
      if (antes && i.value != null && antes.v != null) {
        if (i.value < antes.v) delete ativo.value;
        else if (i.value > antes.v) delete ativo.valuecaiu;
      }
    }
    if (antes) {
      if (i.value != null && antes.v != null && i.value < antes.v) motivos.push(['valuecaiu', ((i.value - antes.v) / antes.v) * 100]);
      if (i.value != null && antes.v != null && i.value > antes.v) motivos.push(['value', null]);
      if (i.projected && !antes.p) motivos.push(['projected', null]);
      if (i.demanda >= 0 && antes.d != null && antes.d >= 0 && i.demanda > antes.d) motivos.push(['demanda', null]);
    }
    for (const [m, pct] of motivos) {
      const a = (est.ativos[id] = est.ativos[id] || { nome: i.nome, motivos: {} });
      a.nome = i.nome;
      const x = a.motivos[m];
      if (x) {
        if (pct != null) x.pct = pct;
      } else {
        a.motivos[m] = { em: o.agora, pct: pct, av: 0 };
      }
    }
    vistosNovo[id] = {
      v: i.value != null ? i.value : null, d: i.demanda, p: !!i.projected,
      r: rap24 == null ? !!(antes && antes.r) : subiuRap,
      q: rap24 == null ? !!(antes && antes.q) : caiuRap,
    };
  }
  est.vistos = vistosNovo;
  store.gravar(ARQ, est);
  return visiveis(est, mostrados);
}

// O motivo que manda no item (selo e notificação).
// so = só os não avisados; selo = só os que viram selo na tela (sem os de queda).
function principal(a, so, selo) {
  for (const m of ORDEM) {
    if (selo && SO_AVISO[m]) continue;
    if (a.motivos[m] && (!so || !a.motivos[m].av)) return m;
  }
  return null;
}

function textoAviso(m, x) {
  if (m === 'rap') return 'RAP ▲ ' + Math.round(x.pct) + '% em 24h';
  if (m === 'queda') return 'RAP ▼ ' + Math.round(-x.pct) + '% em 24h';
  if (m === 'valuecaiu') return 'value caiu ' + Math.round(-x.pct) + '%';
  if (m === 'value') return 'value subiu';
  if (m === 'projected') return 'virou projected';
  return 'demanda subiu';
}

function textoSelo(m, x) {
  if (m === 'rap') return '▲ ' + Math.round(x.pct) + '% RAP';
  if (m === 'value') return '▲ value';
  if (m === 'projected') return '▲ projected';
  return '▲ demanda';
}

// Para a página: { n: itens disparando, por: { assetId: selo } }.
function paraPagina(ativos) {
  const por = {};
  for (const id of Object.keys(ativos)) {
    const m = principal(ativos[id], false, true);
    if (m) por[id] = textoSelo(m, ativos[id].motivos[m]);
  }
  return { n: Object.keys(por).length, por };
}

// Disparos ainda não avisados na notificação: uma linha por item. Marca como
// avisados (grava antes de enviar, como o resto da notificação).
// Retorna [{ id, nome, motivo, texto }].
function separarParaAviso(store, ativos) {
  const est = ler(store);
  const lista = [];
  for (const id of Object.keys(ativos)) {
    const a = est.ativos[id];
    if (!a) continue;
    const m = principal(a, true);
    if (!m) continue;
    const marcados = Object.keys(a.motivos).filter((k) => !a.motivos[k].av);
    lista.push({ id, nome: a.nome, motivo: m, texto: textoAviso(m, a.motivos[m]), marcados });
    for (const k of marcados) a.motivos[k].av = 1;
  }
  if (lista.length) store.gravar(ARQ, est);
  return lista;
}

// DD-11: a notificação não saiu: os disparos voltam a contar como não avisados.
function desfazerAviso(store, lista) {
  if (!lista.length) return;
  const est = ler(store);
  for (const x of lista) {
    const ms = est.ativos[x.id] && est.ativos[x.id].motivos;
    for (const k of x.marcados || []) if (ms && ms[k]) ms[k].av = 0;
  }
  store.gravar(ARQ, est);
}

// ---------- v8.27 (LC-1): value de um ALVO mudou ----------
// Alvos = dados/alvos.json ({ ids: [assetIds] }, gravado pela aba Anúncios; aqui
// só lê). Compara o value do Rolimon's de agora com o último visto; na primeira
// leitura de um alvo, com o retrato do catálogo de ~24 h (catalogo_24h/).
// Arquivo dados/alvos_value.json: { v: 1, vistos: { id: value },
// pend: { id: { de, para } } (mudança ainda não avisada), avisados: { id: value } }.
// O mesmo item+value não avisa duas vezes; se o value volta ao de antes, o aviso some.
const ARQ_ALVOS_VALUE = 'alvos_value';

function lerAlvosValue(store) {
  const d = objeto(store.ler(ARQ_ALVOS_VALUE));
  return { v: 1, vistos: objeto(d.vistos), pend: objeto(d.pend), avisados: objeto(d.avisados) };
}

function idsAlvos(store) {
  const d = objeto(store.ler('alvos'));
  const r = [];
  for (const id of Array.isArray(d.ids) ? d.ids : []) {
    const s = String(id);
    if (/^\d+$/.test(s) && r.indexOf(s) < 0) r.push(s);
  }
  return r;
}

// o = { store, dados, dirDados, agora }. Retorna [{ id, nome, de, para }] (pendentes).
function mudancasAlvos(o) {
  const store = o.store;
  const rol = o.dados && o.dados.rolimons;
  if (!rol || typeof rol !== 'object') return [];
  // Com os values de um cache antigo, a mudança poderia ser falsa.
  if (o.dados.origem && o.dados.origem.values === 'cache-antigo') return [];
  const est = lerAlvosValue(store);
  const ids = idsAlvos(store);
  const eh = {};
  ids.forEach((id) => { eh[id] = 1; });
  // Item que deixou de ser alvo sai do arquivo.
  for (const k of ['vistos', 'pend', 'avisados']) for (const id of Object.keys(est[k])) if (!eh[id]) delete est[k][id];
  let base;
  const lista = [];
  for (const id of ids) {
    const r = rol[id];
    const cur = Array.isArray(r) && r[3] > 0 ? r[3] : null;
    if (cur == null) continue;
    let antes = est.vistos[id] > 0 ? est.vistos[id] : null;
    if (antes == null && !(id in est.vistos)) {
      if (base === undefined) {
        try {
          base = hist.baseCatalogo24h(o.dirDados, o.agora);
        } catch (e) {
          base = null;
        }
      }
      const b = base && base.itens && Array.isArray(base.itens[id]) ? base.itens[id][1] : null;
      antes = b > 0 ? b : null;
    }
    if (antes != null && antes !== cur) {
      const p = est.pend[id];
      est.pend[id] = { de: p && p.de > 0 ? p.de : antes, para: cur };
    }
    const p = est.pend[id];
    if (p && (p.de === p.para || est.avisados[id] === p.para)) delete est.pend[id];
    est.vistos[id] = cur;
    if (est.pend[id]) lista.push({ id, nome: String(r[0] || id), de: est.pend[id].de, para: est.pend[id].para, antes: est.avisados[id] });
  }
  store.gravar(ARQ_ALVOS_VALUE, est);
  return lista;
}

// Marca como avisados (grava antes de enviar, como o resto da notificação).
function marcarAlvosAvisados(store, lista) {
  if (!lista.length) return;
  const est = lerAlvosValue(store);
  for (const x of lista) {
    est.avisados[x.id] = x.para;
    delete est.pend[x.id];
  }
  store.gravar(ARQ_ALVOS_VALUE, est);
}

// DD-11: a notificação deste alvo não saiu: a mudança volta para a espera.
function desfazerAlvo(store, x) {
  const est = lerAlvosValue(store);
  est.pend[x.id] = { de: x.de, para: x.para };
  if (x.antes != null) est.avisados[x.id] = x.antes;
  else delete est.avisados[x.id];
  store.gravar(ARQ_ALVOS_VALUE, est);
}

module.exports = { atualizar, paraPagina, separarParaAviso, desfazerAviso, mudancasAlvos, marcarAlvosAvisados, desfazerAlvo };
