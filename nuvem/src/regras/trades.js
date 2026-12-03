// Sugestão de trade a partir dos Trade Ads do Rolimon's, régua do veredito e
// régua de giro. Funções puras (sem rede, sem KV): usadas pelo bot do Discord.
//
// copiado de src/config.js @ 7c0f7b8 (valores das réguas)
// copiado de src/avaliador.js (somarLado, tipoTrocaLados, demandaMediaLado,
//   calcularVeredito sem os motivos) @ 7c0f7b8
// adaptado de src/anuncios.js (lerAnuncio, calcularCombinacao, melhorDowngrade,
//   melhorUpgrade, analisar) @ 7c0f7b8: só a ABERTURA (decisão D3 de 30/11),
//   sem filtro "Um item seu", sem Plano e sem o "RAP subindo em 24h".
// copiado de src/cartao.js (giroCor) @ 7c0f7b8
// adaptado de src/anuncios.js (giroRec, parteDe, sinal de risco) @ 7c0f7b8

import { valorEfetivo, itemDoRolimons } from './valor.js';

export const REGRAS = {
  faixa: 3, // FAIXA_JUSTA_PCT
  forte: 10, // VEREDITO_FORTE_PCT
  reguaUp: [-20, -9, -7, -5], // VEREDITO_UPGRADE_PCT
  reguaDown: [0, 5, 7, 12], // VEREDITO_DOWNGRADE_PCT
  demRebaixa: 1.5, // DEMANDA_DIF_REBAIXA
  semDadosFracao: 0.5, // DEMANDA_SEM_DADOS_FRACAO
  taxaRobux: 0.3, // TAXA_ROBUX
  maxItens: 4, // MAX_ITENS_POR_LADO
  upTeto: 9, // ANUNCIO_SEU_UPGRADE_TETO_PCT
  upAbertura: 2, // ANUNCIO_SEU_UPGRADE_ABERTURA_PCT
  downMin: 7, // ANUNCIO_SEU_DOWNGRADE_MIN_PCT
  downMax: 16, // ANUNCIO_SEU_DOWNGRADE_MAX_PCT
  downAbertura: 14, // ANUNCIO_SEU_DOWNGRADE_ABERTURA_PCT
  addMax: 500, // ANUNCIO_ADD_MAX_VALUE
  addsMax: 2, // ANUNCIO_ADDS_MAX
  minMedios: 2, // ANUNCIO_SEU_DOWNGRADE_MIN_MEDIOS
  // ANUNCIO_COMBINACAO_MAX_ITENS é 25 no app; na nuvem (10 ms de CPU no plano
  // grátis) a busca usa só os 15 itens mais valiosos e os 60 anúncios mais novos.
  pool: 15,
  maxAnuncios: 60,
  guardarHoras: 2, // ANUNCIOS_GUARDAR_HORAS
  giro: {
    verdeAte: [5000, 15000], // ANUNCIO_GIRO_VERDE_ATE
    verdeVendas: [3, 2, 1], // ANUNCIO_GIRO_VERDE_VENDAS
    vermelhoValue: 20000, // ANUNCIO_GIRO_VERMELHO_VALUE
    vermelhoVendas: [1, 0.3], // ANUNCIO_GIRO_VERMELHO_VENDAS
    demVermelha: 1, // ANUNCIO_GIRO_DEMANDA_VERMELHA
    riscoPct: 15, // ANUNCIO_RISCO_VALUE_PCT
  },
  // Alertas (src/notificacoes.js + config NOTIF_*)
  notifIdadeMaxMin: 60, // NOTIF_ANUNCIO_IDADE_MAX_MIN
  notifDowngradeMinPct: 10, // NOTIF_DOWNGRADE_MIN_PCT / NOTIF_SUGESTAO_MIN_PCT
  notifMaxDia: 5, // NOTIF_MAX_DIA
  silencio: [0, 8], // SILENCIO_INICIO_H, SILENCIO_FIM_H (horário de Brasília)
};

const TAGS = {
  1: 'demand', 2: 'rares', 3: 'robux', 4: 'any', 5: 'upgrade',
  6: 'downgrade', 7: 'rap', 8: 'wishlist', 9: 'projecteds', 10: 'adds',
};

export const NIVEIS = ['Não vale de jeito nenhum', 'Não vale a pena', 'Troca justa', 'Vale a pena', 'Vale muito a pena'];

// ---------- Anúncio ----------

function nomeTag(t) {
  if (typeof t === 'number' || /^\d+$/.test(String(t))) return TAGS[Number(t)] || 'tag ' + t;
  return String(t || '').toLowerCase();
}

function listaIds(x) {
  if (x == null) return [];
  if (!Array.isArray(x)) return null;
  const r = [];
  for (const v of x) {
    const n = v && typeof v === 'object' ? v.id || v.assetId : v;
    if (n == null || !/^\d+$/.test(String(n))) return null;
    r.push(String(n));
  }
  return r;
}

// copiado de src/anuncios.js (lerAnuncio) @ 7c0f7b8
// Um anúncio bruto -> [id, criadoMs, userId, username, oferta[], robux, pedido[], tags[]]
export function lerAnuncio(row) {
  let id, criado, userId, nome, oferta, pedido;
  if (Array.isArray(row) && row.length >= 6) {
    [id, criado, userId, nome, oferta, pedido] = row;
  } else if (row && typeof row === 'object') {
    id = row.id != null ? row.id : row.ad_id;
    criado = row.created;
    userId = row.user_id != null ? row.user_id : row.userId;
    nome = row.username;
    oferta = row.offer;
    pedido = row.request;
  } else {
    return { erro: 'linha em formato desconhecido' };
  }
  if (id == null) return { erro: 'anúncio sem id' };
  if (!oferta || typeof oferta !== 'object') return { erro: 'oferta em formato inesperado' };
  if (!pedido || typeof pedido !== 'object') return { erro: 'pedido em formato inesperado' };
  const itensOferta = listaIds(oferta.items);
  const itensPedido = listaIds(pedido.items);
  if (itensOferta === null || itensPedido === null) return { erro: 'itens em formato inesperado' };
  const robux = Math.max(Math.floor(Number(oferta.robux) || 0), 0);
  const tags = Array.isArray(pedido.tags) ? pedido.tags.map(nomeTag) : [];
  let ms = Number(criado);
  if (!(ms > 0)) ms = null;
  else if (ms < 1e12) ms *= 1000;
  return { ad: [String(id), ms, Number(userId) || 0, String(nome || ''), itensOferta, robux, itensPedido, tags] };
}

// ---------- Veredito ----------

export function somarLado(itens, robuxBruto, recebe) {
  const robux = recebe ? Math.floor(robuxBruto * (1 - REGRAS.taxaRobux)) : robuxBruto;
  const t = { value: robux, rap: robux, robux, qtd: itens.length };
  for (const i of itens) {
    t.value += valorEfetivo(i);
    t.rap += i.rap;
  }
  return t;
}

export function tipoTrocaLados(td, tr) {
  if (!td.qtd || !tr.qtd || td.qtd === tr.qtd) return null;
  return tr.qtd < td.qtd ? 'upgrade' : 'downgrade';
}

function demandaMediaLado(itens) {
  let soma = 0;
  let peso = 0;
  for (const i of itens) {
    if (i.dem >= 0) {
      const w = Math.max(valorEfetivo(i), 1);
      soma += i.dem * w;
      peso += w;
    }
  }
  return peso ? soma / peso : null;
}

// Só o nível (os motivos ficam para o /th avaliar). nivel 0..4, -1 = Cuidado.
export function calcularVeredito(dou, rec, td, tr, tipo) {
  if (!(td.qtd || td.robux) || !(tr.qtd || tr.robux)) return null;
  const pct = td.value > 0 ? ((tr.value - td.value) / td.value) * 100 : tr.value > td.value ? 100 : 0;
  const regua = tipo === 'upgrade' ? REGRAS.reguaUp : tipo === 'downgrade' ? REGRAS.reguaDown : null;
  let n;
  if (regua) n = pct >= regua[3] ? 4 : pct >= regua[2] ? 3 : pct >= regua[1] ? 2 : pct >= regua[0] ? 1 : 0;
  else n = pct >= REGRAS.forte ? 4 : pct >= REGRAS.faixa ? 3 : pct > -REGRAS.faixa ? 2 : pct > -REGRAS.forte ? 1 : 0;

  const mD = demandaMediaLado(dou);
  const mR = demandaMediaLado(rec);
  if (mD != null && mR != null && mR - mD <= -REGRAS.demRebaixa && n > 0) n--;

  const valorItensRec = tr.value - tr.robux;
  let valorSemDem = 0;
  for (const i of rec) if (!(i.dem >= 0)) valorSemDem += valorEfetivo(i);
  if (mD != null && valorItensRec > 0 && valorSemDem / valorItensRec > REGRAS.semDadosFracao && n > 0) n--;

  const forte = rec.some((i) => i.projected || i.dem === 0) || dou.some((i) => i.hold);
  const forma = tipo || (td.qtd && tr.qtd ? 'sidegrade' : null);
  if (forte) return { titulo: 'Cuidado', nivel: -1, forma };
  return { titulo: NIVEIS[n], nivel: n, forma };
}

// ---------- Giro ----------

// copiado de src/cartao.js (giroCor) @ 7c0f7b8: 'pos' | 'neg' | 'cin' | null (sem vendas)
export function giroCor(v, base, G) {
  G = G || REGRAS.giro;
  if (v == null) return null;
  base = base > 0 ? base : 0;
  const verde = base <= G.verdeAte[0] ? G.verdeVendas[0] : base <= G.verdeAte[1] ? G.verdeVendas[1] : G.verdeVendas[2];
  if (v >= verde) return 'pos';
  if (v < (base < G.vermelhoValue ? G.vermelhoVendas[0] : G.vermelhoVendas[1])) return 'neg';
  return 'cin';
}

// Item do Recebo: 'neg' | 'ok' | 'sem'. Sem vendas, demanda Baixa/Terrível já
// conta como vermelho (decisão do Rafael); com vendas, as vendas decidem.
// linhas = { assetId: { v: vendas/dia, b: Best } } (KV "linhas").
export function giroRec(i, linhas) {
  const l = linhas && linhas[i.id];
  const c = giroCor(l && l.v != null ? l.v : null, valorEfetivo(i));
  if (c === 'neg') return 'neg';
  if (c === 'pos' || c === 'cin') return 'ok';
  if (i.dem >= 0 && i.dem <= REGRAS.giro.demVermelha) return 'neg';
  return 'sem';
}

// Parte da lista: 'outros' (item vermelho no Recebo), 'busca' (sem vendas) ou 'bons'.
export function parteDe(r, linhas) {
  let sem = false;
  for (const i of r.rec) {
    const e = giroRec(i, linhas);
    if (e === 'neg') return 'outros';
    if (e === 'sem') sem = true;
  }
  return sem ? 'busca' : 'bons';
}

// Sinal de risco (precisa do Best; sem Best, sem sinal).
// Dou: Best acima do RAP (o RAP deve subir) → '↑'.
// Recebo: value 15% ou mais acima do maior entre RAP e Best → '↓'.
export function risco(i, lado, linhas) {
  const l = linhas && linhas[i.id];
  const best = l && l.b > 0 ? l.b : null;
  if (!best) return '';
  if (lado === 'dou' && best > i.rap) return '↑';
  if (lado === 'rec' && i.value && i.value >= (1 + REGRAS.giro.riscoPct / 100) * Math.max(i.rap, best)) return '↓';
  // Inventário: os dois sinais (↑ = vai valorizar, não venda barato; ↓ = value pode cair).
  if (lado === 'inv') return best > i.rap ? '↑' : i.value && i.value >= (1 + REGRAS.giro.riscoPct / 100) * Math.max(i.rap, best) ? '↓' : '';
  return '';
}

// ---------- Analisador ----------

// catalogo = { assetId: linha crua do itemdetails v2 }
// inv = [{ uaid, id, hold }] (playerassets)
export function criarAnalisador(catalogo, inv, meuId) {
  const C = catalogo || {};
  const P = REGRAS;
  const porAsset = {};
  const emHold = {};
  const meus = [];
  for (const x of inv || []) {
    if (x.hold) {
      emHold[x.id] = (emHold[x.id] || 0) + 1;
      continue;
    }
    const i = itemDoRolimons(x.id, C[x.id]);
    if (!i) continue;
    i.uaid = x.uaid;
    i.doInventario = true;
    i.vb = valorEfetivo(i);
    meus.push(i);
    (porAsset[i.id] = porAsset[i.id] || []).push(i);
  }
  const meusOrdenados = meus.slice().sort((a, b) => b.vb - a.vb);
  const memo = {};

  const ganho = (td, tr) => (td.value > 0 ? ((tr.value - td.value) / td.value) * 100 : null);
  function repetidos(dou, rec) {
    const noRec = new Set(rec.map((i) => i.id));
    return [...new Set(dou.filter((i) => noRec.has(i.id)).map((i) => i.nome))];
  }

  // Melhor combinação dos seus itens para receber T: de minQ a maxQ itens,
  // ganho entre lo% e hi%, o mais perto de alvo%. Empate: menos itens.
  function melhorCombinacao(T, minQ, maxQ, lo, hi, alvo, proibidos) {
    const chave = [Math.round(T), minQ, maxQ, lo, hi, alvo, Object.keys(proibidos).sort().join(',')].join('|');
    if (!(chave in memo)) memo[chave] = calcularCombinacao(T, minQ, maxQ, lo, hi, alvo, proibidos);
    return memo[chave];
  }
  function calcularCombinacao(T, minQ, maxQ, lo, hi, alvo, proibidos) {
    minQ = Math.max(minQ, 1);
    maxQ = Math.min(maxQ, P.maxItens);
    if (!(T > 0) || maxQ < minQ) return null;
    const sMin = T / (1 + hi / 100);
    const sMax = T / (1 + lo / 100);
    const pool = [];
    for (let k = 0; k < meusOrdenados.length && pool.length < P.pool; k++) {
      const x = meusOrdenados[k];
      if (proibidos[x.id]) continue;
      if (x.vb > 0 && x.vb <= sMax) pool.push(x);
    }
    const escolha = [];
    let melhor = null;
    function testar(soma) {
      if (escolha.length < minQ || soma < sMin) return;
      const p = ((T - soma) / soma) * 100;
      const nota = Math.abs(p - alvo);
      if (!melhor || nota < melhor.nota - 1e-9 || (Math.abs(nota - melhor.nota) < 1e-9 && escolha.length < melhor.itens.length)) {
        melhor = { nota, pct: p, itens: escolha.slice() };
      }
    }
    function descer(inicio, soma) {
      testar(soma);
      if (escolha.length >= maxQ) return;
      for (let k = inicio; k < pool.length; k++) {
        const s = soma + pool[k].vb;
        if (s > sMax) continue;
        escolha.push(pool[k]);
        descer(k + 1, s);
        escolha.pop();
      }
    }
    descer(0, 0);
    return melhor;
  }

  // SEU DOWNGRADE (tag "upgrade" do dono): você dá 1 item e pede uma parte da
  // oferta (pelo menos minMedios médios, no máximo addsMax adds). Abertura.
  function melhorDowngrade(rec) {
    const ofertas = [];
    const n = Math.min(rec.length, 8);
    for (let m = 1; m < 1 << n; m++) {
      const itens = [];
      const ids = {};
      let soma = 0;
      let nucleo = 0;
      let medios = 0;
      let adds = 0;
      let ok = true;
      for (let j = 0; j < n; j++) {
        if (!(m & (1 << j))) continue;
        const vb = valorEfetivo(rec[j]);
        if (!(vb > 0)) {
          ok = false;
          break;
        }
        itens.push(rec[j]);
        ids[rec[j].id] = true;
        soma += vb;
        if (vb > P.addMax) {
          medios++;
          nucleo += vb;
        } else adds++;
      }
      if (!ok || medios < P.minMedios || adds > P.addsMax || itens.length > P.maxItens) continue;
      ofertas.push({ itens, ids, soma, nucleo });
    }
    if (!ofertas.length) return null;
    let melhor = null;
    for (const x of meusOrdenados) {
      if (!(x.vb > 0)) continue;
      for (const o of ofertas) {
        const pN = ((o.nucleo - x.vb) / x.vb) * 100;
        const p = ((o.soma - x.vb) / x.vb) * 100;
        if (pN < P.downMin || p > P.downMax + 1e-9) continue;
        if (o.ids[x.id]) continue;
        const nota = Math.abs(p - P.downAbertura);
        const qtd = o.itens.length + 1;
        if (!melhor || nota < melhor.nota - 1e-9 || (Math.abs(nota - melhor.nota) < 1e-9 && qtd < melhor.qtd)) {
          melhor = { nota, qtd, dou: [x], rec: o.itens };
        }
      }
    }
    return melhor;
  }

  // SEU UPGRADE (tag "downgrade" do dono): você pede 1 item dele e dá de 2 a 4
  // itens seus, pagando de 0 a upTeto% a mais (abertura perto de upAbertura%).
  function melhorUpgrade(rec) {
    let melhor = null;
    for (const r of rec) {
      const vb = valorEfetivo(r);
      if (!(vb > 0)) continue;
      const proibidos = { [r.id]: true };
      const c = melhorCombinacao(vb, 2, P.maxItens, -P.upTeto, 0, -P.upAbertura, proibidos);
      if (!c) continue;
      const qtd = c.itens.length + 1;
      if (!melhor || c.nota < melhor.nota - 1e-9 || (Math.abs(c.nota - melhor.nota) < 1e-9 && qtd < melhor.qtd)) {
        melhor = { nota: c.nota, qtd, dou: c.itens, rec: [r] };
      }
    }
    return melhor;
  }

  // ad = [id, criadoMs, userId, username, oferta[], robux, pedido[], tags[]]
  // Devolve { descarte } ou { modo, ad, dou, rec, robux, td, tr, tipo, v, pct, mesmo, nota }.
  function analisar(ad) {
    if (meuId && ad[2] === Number(meuId)) return { descarte: 'anúncio seu' };
    const rec = [];
    for (const id of ad[4]) {
      const i = itemDoRolimons(id, C[id]);
      if (!i) return { descarte: 'oferece item fora do catálogo' };
      rec.push(i);
    }
    if (!rec.length && !ad[5]) return { descarte: 'oferta vazia' };
    for (const i of rec) {
      if (i.projected) return { descarte: 'oferece item projected' };
      if (i.dem === 0) return { descarte: 'oferece item com demanda terrível' };
    }
    const tags = ad[7] || [];

    // 1. Pede itens: você precisa ter todos (cópias sem hold).
    if (ad[6].length) {
      const usados = {};
      const dou = [];
      for (const id of ad[6]) {
        const livres = porAsset[id] || [];
        const n = usados[id] || 0;
        if (n >= livres.length) {
          return { descarte: emHold[id] ? 'pede item seu que está em hold' : 'pede itens que você não tem' };
        }
        dou.push(livres[n]);
        usados[id] = n + 1;
      }
      const tr = somarLado(rec, ad[5], true);
      const td = somarLado(dou, 0, false);
      const p = ganho(td, tr);
      const mesmo = repetidos(dou, rec);
      if (mesmo.length && p != null && p < 0) return { descarte: 'mesmo item dos dois lados com ganho negativo' };
      const tipo = tipoTrocaLados(td, tr);
      const v = calcularVeredito(dou, rec, td, tr, tipo);
      if (!v || v.nivel == null || v.nivel < 3) return { descarte: 'pede seus itens, mas não vale a pena' };
      return { modo: 'itens', ad, dou, rec, robux: ad[5], td, tr, tipo, v, pct: p, mesmo, nota: 'Ele pede itens que você tem.' };
    }

    // 2. Pede só tags: monta a combinação com os seus itens.
    if (!tags.length) return { descarte: 'não pede nada' };
    const querUp = tags.includes('upgrade');
    const querDown = tags.includes('downgrade');
    if (!querUp && !querDown) return { descarte: 'pede só outras tags' };
    if (!rec.length) return { descarte: 'oferta só de Robux' };
    const opcoes = [];
    if (querUp) opcoes.push({ tag: 'upgrade', s: melhorDowngrade(rec) });
    if (querDown) opcoes.push({ tag: 'downgrade', s: melhorUpgrade(rec) });
    let melhor = null;
    for (const o of opcoes) {
      if (!o.s) continue;
      o.tr = somarLado(o.s.rec, 0, true);
      o.td = somarLado(o.s.dou, 0, false);
      o.tipo = tipoTrocaLados(o.td, o.tr);
      o.v = calcularVeredito(o.s.dou, o.s.rec, o.td, o.tr, o.tipo);
      o.p = ganho(o.td, o.tr);
      o.nivel = o.v && o.v.nivel != null ? o.v.nivel : -2;
      if (!melhor || o.nivel > melhor.nivel || (o.nivel === melhor.nivel && (o.p ?? -1e9) > (melhor.p ?? -1e9))) melhor = o;
    }
    if (!melhor) return { descarte: 'nenhuma combinação sua na faixa' };
    const kq = rec.length;
    const nRec = melhor.s.rec.length;
    const pede = nRec === kq ? (kq === 1 ? 'pede o item dele' : 'pede os ' + kq + ' itens que ele oferece') : 'pede só ' + nRec + ' dos ' + kq + ' itens que ele oferece';
    const nota = melhor.tag === 'upgrade'
      ? 'Ele quer upgrade: você dá 1 item e ' + pede + '.'
      : 'Ele quer downgrade: você dá vários itens e ' + pede + '.';
    return {
      modo: 'tag', tag: melhor.tag, ad, dou: melhor.s.dou, rec: melhor.s.rec, robux: 0, td: melhor.td, tr: melhor.tr,
      tipo: melhor.tipo, v: melhor.v, pct: melhor.p, mesmo: repetidos(melhor.s.dou, melhor.s.rec), nota,
    };
  }

  return { analisar, meus, emHold };
}

// Analisa todos os anúncios recentes e separa as listas do bot.
// Devolve { upgrade: [r], downgrade: [r], lidos, descartes } com r.parte e r.chave,
// ordenadas: 'bons' antes de 'busca' antes de 'outros', depois maior ganho.
// alvos = [assetId]: trade com alvo no Recebo vai para a parte 'alvos', no topo,
// e passa na frente da régua de giro (como nos Anúncios do app).
export function separarTrades(anuncios, A, linhas, agora, alvos) {
  const ehAlvo = new Set((alvos || []).map(String));
  const limite = agora - REGRAS.guardarHoras * 3600000;
  const vistos = new Set();
  const listas = { upgrade: [], downgrade: [] };
  const descartes = {};
  let lidos = 0;
  const ads = [];
  for (const row of anuncios) {
    const x = lerAnuncio(row);
    if (x.erro) {
      descartes[x.erro] = (descartes[x.erro] || 0) + 1;
      continue;
    }
    lidos++;
    const ad = x.ad;
    if (!ad[1]) {
      ad[1] = agora;
      ad.semHora = true; // o 🔥 agora não confia nesse "há 0 min"
    }
    if (ad[1] >= limite) ads.push(ad);
  }
  // Só os mais novos (limite de CPU do Worker).
  ads.sort((a, b) => b[1] - a[1]);
  for (const ad of ads.slice(0, REGRAS.maxAnuncios)) {
    const r = A.analisar(ad);
    if (r.descarte) {
      descartes[r.descarte] = (descartes[r.descarte] || 0) + 1;
      continue;
    }
    if (!r.v || r.v.nivel < 2 || (r.tipo !== 'upgrade' && r.tipo !== 'downgrade')) continue;
    // Mesma proposta da mesma pessoa (anúncio repetido): fica só a mais nova.
    const chave = ad[2] + ':' + r.rec.map((i) => i.id).sort().join(',') + '>' + r.dou.map((i) => i.id).sort().join(',');
    if (vistos.has(chave)) continue;
    vistos.add(chave);
    r.chave = chave;
    r.alvos = r.rec.filter((i) => ehAlvo.has(i.id)).map((i) => i.nome);
    r.parte = r.alvos.length ? 'alvos' : parteDe(r, linhas);
    listas[r.tipo].push(r);
  }
  const ordemParte = { alvos: -1, bons: 0, busca: 1, outros: 2 };
  const cmp = (a, b) =>
    ordemParte[a.parte] - ordemParte[b.parte] || b.v.nivel - a.v.nivel || (b.pct ?? -1e9) - (a.pct ?? -1e9) || b.ad[1] - a.ad[1];
  listas.upgrade.sort(cmp);
  listas.downgrade.sort(cmp);
  return { upgrade: listas.upgrade, downgrade: listas.downgrade, lidos, descartes };
}

// Nota para juntar upgrade e downgrade numa lista só (ganho e giro):
//   ganho = quanto a % passa do "Vale a pena" da régua da forma (upgrade −7%,
//           downgrade +7%), para comparar as duas formas na mesma escala;
//   giro  = parte do Recebo que gira (🟢 = 1, ⚪ = 0,5, sem vendas = 0,25),
//           vale até 4 pontos.
function notaTrade(r, linhas) {
  const limiar = r.tipo === 'upgrade' ? REGRAS.reguaUp[2] : REGRAS.reguaDown[2];
  let g = 0;
  for (const i of r.rec) {
    const l = linhas && linhas[i.id];
    const c = giroCor(l && l.v != null ? l.v : null, valorEfetivo(i));
    g += c === 'pos' ? 1 : c === 'cin' ? 0.5 : 0.25;
  }
  return (r.pct - limiar) + 4 * (r.rec.length ? g / r.rec.length : 0);
}

// 🏆 best trade ads (substituiu o 🔥 agora, o ⬆️ upgrade e o ⬇️ downgrade):
// as melhores trades, upgrade e downgrade juntos, "Vale a pena" ou melhor e
// sem item vermelho no Recebo. Empate = o anúncio mais novo (sem hora: por último).
export const BEST_MAX = 10;
export function melhoresTrades(lista, linhas, max) {
  return lista
    .filter((r) => r.v && r.v.nivel >= 3 && r.ad && r.pct != null && r.rec.every((i) => giroRec(i, linhas) !== 'neg'))
    .map((r) => ({ r, a: r.alvos && r.alvos.length ? 1 : 0, n: Math.round(notaTrade(r, linhas) * 100) / 100, t: r.ad.semHora ? 0 : r.ad[1] }))
    // Alvo no Recebo vem primeiro (pedido do Rafael em 03/12); depois ganho e giro.
    .sort((a, b) => b.a - a.a || b.n - a.n || b.t - a.t)
    .slice(0, max || BEST_MAX)
    .map((x) => x.r);
}

// Trade forte o bastante para o 🔔 alertas, como no app (src/notificacoes.js):
// - anúncio que pede itens seus (passaNaRegua): upgrade "Vale muito a pena";
//   downgrade "Vale a pena" ou mais com +10% ou mais;
// - sugestão montada pelas tags (sugestaoForte): só o seu downgrade, com a
//   abertura em +10% ou mais. O seu upgrade sugerido não avisa (a abertura em
//   −2% sempre cairia em "Vale muito" e encheria o canal).
// E só com itens bons no Recebo.
export function tradeForte(r) {
  if (!r || !r.v || r.v.nivel < 0) return false;
  // 🎯 Alvo no Recebo: avisa a partir de "Vale a pena".
  if (r.parte === 'alvos') return r.v.nivel >= 3;
  if (r.parte !== 'bons') return false;
  if (r.modo === 'tag') return r.tipo === 'downgrade' && r.pct >= REGRAS.notifDowngradeMinPct;
  if (r.tipo === 'upgrade') return r.v.nivel === 4;
  if (r.tipo === 'downgrade') return r.v.nivel >= 3 && r.pct >= REGRAS.notifDowngradeMinPct;
  return false;
}
