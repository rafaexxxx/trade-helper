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
  if (m === 'rap') return 'RAP +' + Math.round(x.pct) + '% em 24 h';
  if (m === 'queda') return 'RAP caiu ' + Math.round(-x.pct) + '% em 24 h';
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
    lista.push({ id, nome: a.nome, motivo: m, texto: textoAviso(m, a.motivos[m]) });
    for (const k of Object.keys(a.motivos)) a.motivos[k].av = 1;
  }
  if (lista.length) store.gravar(ARQ, est);
  return lista;
}

module.exports = { atualizar, paraPagina, separarParaAviso };
