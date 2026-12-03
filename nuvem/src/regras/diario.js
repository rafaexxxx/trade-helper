// Diário (trades feitas) e estimativa do hold, pela diferença entre dois
// inventários seguidos do Rolimon's (playerassets). Função pura.
//
// adaptado de src/diario.js (detectar) @ 7c0f7b8, mais simples:
//   - saiu E entrou na mesma rodada = trade;
//   - só um lado mudou: a metade fica "solta" e espera até 24h pela outra
//     (DIARIO_JANELA_H); se a outra chegar, vira trade;
//   - item que sumiu e voltou em até 48h não conta (SUMIDOS_HORAS);
//   - item que entrou solto e saiu de novo se anula (comprou e revendeu).
//   Diferença: no app a trade fica "pendente" até você confirmar; aqui entra
//   direto no diário (a confirmação fica para uma próxima versão).
//
// Hold: o Rolimon's só diz SE está em hold, não até quando. A estimativa usa
// quando o item apareceu no inventário: +2 dias se veio de trade, +7 se veio
// sozinho (compra no catálogo). Item que já estava em hold na 1ª leitura: sem data.

export const JANELA_MS = 24 * 3600000;
export const SUMIDOS_MS = 48 * 3600000;
export const DIAS_HOLD = { trade: 2, compra: 7 };
const MAX_ITENS = 40;

// est: { inv: {uaid: assetId}, sumidos: {uaid: ms}, soltos: { saiu: {uaid: {a, em}}, entrou: {...} },
//        holdInfo: { uaid: { desde: ms|null, fonte: 'trade'|'compra'|'?' } } } (é alterado aqui)
// inv: [{ uaid, id, hold }]
// info(assetId) -> { n: nome, v: value base agora }
// Devolve { trades: [{ id, em, saiu: [it], entrou: [it] }], mudou } com it = { u, a, n, v }.
export function detectarTrades(est, inv, info, agora) {
  const atual = {};
  for (const x of inv) atual[x.uaid] = x.id;
  const trades = [];
  const antesJSON = JSON.stringify([est.inv || null, est.sumidos || {}, est.soltos || {}, est.holdInfo || {}]);

  if (!est.inv) {
    est.inv = atual;
    est.sumidos = {};
    est.soltos = { saiu: {}, entrou: {} };
    est.holdInfo = {};
    for (const x of inv) if (x.hold) est.holdInfo[x.uaid] = { desde: null, fonte: '?' };
    return { trades, mudou: true };
  }

  const sumidos = est.sumidos || {};
  const soltos = est.soltos || { saiu: {}, entrou: {} };
  soltos.saiu = soltos.saiu || {};
  soltos.entrou = soltos.entrou || {};
  for (const u of Object.keys(sumidos)) if (agora - sumidos[u] > SUMIDOS_MS) delete sumidos[u];
  for (const lado of ['saiu', 'entrou']) for (const u of Object.keys(soltos[lado])) if (agora - soltos[lado][u].em > JANELA_MS) delete soltos[lado][u];

  let saiu = Object.keys(est.inv).filter((u) => !(u in atual));
  let entrou = Object.keys(atual).filter((u) => !(u in est.inv));
  // Voltou (sumiu há pouco): não é entrada nova.
  entrou = entrou.filter((u) => {
    if (sumidos[u]) {
      delete sumidos[u];
      delete soltos.saiu[u]; // senão vira um "saiu" fantasma e casa com a próxima entrada
      return false;
    }
    return true;
  });
  // Entrou solto e saiu de novo: se anula.
  saiu = saiu.filter((u) => {
    if (soltos.entrou[u]) {
      delete soltos.entrou[u];
      return false;
    }
    return true;
  });
  for (const u of saiu) sumidos[u] = agora;

  const itemDe = (u, a) => {
    const i = info(a) || {};
    return { u, a: String(a), n: i.n || String(a), v: i.v || 0 };
  };
  const nova = (s, e) => {
    if (!s.length || !e.length) return;
    trades.push({ id: String(agora) + '-' + trades.length, em: agora, saiu: s.slice(0, MAX_ITENS), entrou: e.slice(0, MAX_ITENS) });
  };
  const daqui = (lista, mapa) => lista.map((u) => itemDe(u, mapa[u]));
  const dosSoltos = (lado) => Object.keys(soltos[lado]).map((u) => itemDe(u, soltos[lado][u].a));

  if (saiu.length && entrou.length) {
    nova(daqui(saiu, est.inv), daqui(entrou, atual));
  } else if (saiu.length) {
    if (Object.keys(soltos.entrou).length) {
      nova(daqui(saiu, est.inv), dosSoltos('entrou'));
      soltos.entrou = {};
    } else for (const u of saiu) soltos.saiu[u] = { a: est.inv[u], em: agora };
  } else if (entrou.length) {
    if (Object.keys(soltos.saiu).length) {
      nova(dosSoltos('saiu'), daqui(entrou, atual));
      soltos.saiu = {};
    } else for (const u of entrou) soltos.entrou[u] = { a: atual[u], em: agora };
  }

  // Hold: de onde veio cada item travado.
  const deTrade = new Set();
  for (const t of trades) for (const it of t.entrou) deTrade.add(it.u);
  const novos = new Set(entrou);
  const hi = est.holdInfo || {};
  for (const u of Object.keys(hi)) {
    if (deTrade.has(u)) hi[u].fonte = 'trade';
  }
  for (const x of inv) {
    if (!x.hold) continue;
    if (!hi[x.uaid]) {
      hi[x.uaid] = novos.has(x.uaid) ? { desde: agora, fonte: deTrade.has(x.uaid) ? 'trade' : 'compra' } : { desde: null, fonte: '?' };
    }
  }
  const travados = new Set(inv.filter((x) => x.hold).map((x) => x.uaid));
  for (const u of Object.keys(hi)) if (!travados.has(u)) delete hi[u];

  est.inv = atual;
  est.sumidos = sumidos;
  est.soltos = soltos;
  est.holdInfo = hi;
  const mudou = JSON.stringify([est.inv, est.sumidos, est.soltos, est.holdInfo]) !== antesJSON;
  return { trades, mudou };
}

// Quando o hold deve acabar (ms) ou null se não dá para saber.
export function liberaEm(h) {
  if (!h || !h.desde || !DIAS_HOLD[h.fonte]) return null;
  return h.desde + DIAS_HOLD[h.fonte] * 86400000;
}

// Lucro de uma trade: value de hoje (ou o guardado) do que entrou menos o que saiu.
// adaptado de src/diario.js (lucro) @ 7c0f7b8 (sem Robux: o bot não pergunta).
export function lucro(t, valorHoje) {
  const v = (it) => {
    const h = valorHoje ? valorHoje(it.a) : null;
    return h > 0 ? h : it.v || 0;
  };
  return t.entrou.reduce((s, it) => s + v(it), 0) - t.saiu.reduce((s, it) => s + v(it), 0) + (t.robux || 0);
}
