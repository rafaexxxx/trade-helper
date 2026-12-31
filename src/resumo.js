// Itens (v9): o que mudou desde a última vez que ele abriu a aba "Mudou", o total dos
// últimos 30 dias (gráfico do Tenho) e os disparos dos itens dele. A tela fica em
// html-inventario.js; aqui só saem os dados.
const analise = require('analise');
const { periodoReal } = require('html-item');

const ARQ = 'resumo_visto';
const ARQ_TOTAL = 'resumo_total';
const DIA = 86400000;

function num(x) {
  const n = Number(x);
  return isFinite(n) ? n : 0;
}

function pct(a, b) {
  return a > 0 ? ((b - a) / a) * 100 : 0;
}

// Um item por assetId (cópias repetidas têm o mesmo preço).
function porAsset(itens) {
  const m = {};
  for (const i of itens || []) {
    const k = String(i.assetId);
    if (!m[k]) {
      m[k] = {
        nome: i.nome || 'Item ' + k, rap: num(i.rap), value: num(i.valorEfetivo != null ? i.valorEfetivo : i.value),
        // temV: o item tem value de verdade (sem ele, "value" é só o RAP repetido).
        temV: num(i.value) > 0, demanda: i.demanda != null ? num(i.demanda) : -1, uaids: [],
      };
    }
    m[k].uaids.push(String(i.uaid));
  }
  return m;
}

// { data, itens, base }: itens = { uaid: [rap, value, demanda, 1 se tem value] } de quando
// ele abriu a aba; base = o retrato anterior ({ data, ate, itens }), que segura a lista na
// tela por 24 h depois de vista (só o número da aba some na hora).
function lerVisto(store) {
  let d = null;
  try {
    d = store.ler(ARQ);
  } catch (e) {
    d = null;
  }
  return d && d.itens && typeof d.itens === 'object' ? d : null;
}

// Chamado pela ponte `resumovisto` quando a aba Mudou abre.
function gravarVisto(store, itens, agora) {
  const v = lerVisto(store);
  const mapa = {};
  for (const i of itens || []) {
    mapa[String(i.uaid)] = [num(i.rap), num(i.valorEfetivo != null ? i.valorEfetivo : i.value), i.demanda != null ? num(i.demanda) : -1, num(i.value) > 0 ? 1 : 0];
  }
  const base = v ? (v.base && v.base.ate > agora ? v.base : { data: v.data, ate: agora + DIA, itens: v.itens }) : null;
  store.gravar(ARQ, { data: agora, itens: mapa, base });
}

// O que mudou nos itens de agora em relação a um retrato, do mais forte para o mais fraco.
// Uma linha por dado: { id, nome, c: 'value' | 'rap' | 'dem', de, para }.
function mudancas(ret, atual) {
  const l = [];
  for (const k of Object.keys(atual)) {
    const a = atual[k];
    const u = a.uaids.filter((x) => ret[x])[0];
    if (!u) continue;
    const r0 = ret[u];
    const rap0 = num(r0[0]);
    const v0 = num(r0[1]);
    const dr = Math.abs(pct(rap0, a.rap));
    // Retrato antigo (sem o 4º campo): value diferente do RAP = tinha value.
    const tinhaV = r0.length > 3 ? !!num(r0[3]) : v0 !== rap0 || a.temV;
    const dv = tinhaV && a.temV ? Math.abs(pct(v0, a.value)) : 0;
    const d0 = r0.length > 2 ? num(r0[2]) : -1;
    const x = { id: k, nome: a.nome };
    // null = sem value.
    if (tinhaV !== a.temV) l.push([1000, Object.assign({ c: 'value', de: tinhaV ? v0 : null, para: a.temV ? a.value : null }, x)]);
    else if (dv >= 0.05) l.push([dv, Object.assign({ c: 'value', de: v0, para: a.value }, x)]);
    if (dr >= 0.05) l.push([dr, Object.assign({ c: 'rap', de: rap0, para: a.rap }, x)]);
    if (d0 >= 0 && a.demanda >= 0 && d0 !== a.demanda) {
      l.push([0.01, Object.assign({ c: 'dem', de: analise.rotuloDemanda(d0), para: analise.rotuloDemanda(a.demanda), sobe: a.demanda > d0 }, x)]);
    }
  }
  return l.sort((x, y) => y[0] - x[0]).map((x) => x[1]);
}

// Série dos totais [[t, rap, value]]: um ponto a cada 3 h nos últimos 8 dias e um por dia
// (o último) até 31 dias. Só entra ponto com a lista do Rolimon's: a do Roblox pode trazer
// item a mais e inflar o total.
function serieTotal(store, totais, agora, fonte) {
  let s = [];
  try {
    const d = store.ler(ARQ_TOTAL);
    if (Array.isArray(d)) s = d;
  } catch (e) {
    s = [];
  }
  if (fonte !== 'rolimons') return s;
  const ult = s[s.length - 1];
  if (!ult || agora - ult[0] >= 3 * 3600000) s.push([agora, num(totais.rap), num(totais.value)]);
  s = s.filter((p, k) => p[0] >= agora - 31 * DIA &&
    (p[0] >= agora - 8 * DIA || !s[k + 1] || new Date(s[k + 1][0]).toDateString() !== new Date(p[0]).toDateString()));
  try {
    store.gravar(ARQ_TOTAL, s);
  } catch (e) {
    // sem gravar: tenta na próxima
  }
  return s;
}

// O ponto de 7 dias atrás (com até 12 h de diferença) ou null.
function ponto7d(s, agora) {
  let melhor = null;
  for (const p of s) {
    const dist = Math.abs(p[0] - (agora - 7 * DIA));
    if (dist <= 12 * 3600000 && (!melhor || dist < melhor.dist)) melhor = { p, dist };
  }
  return melhor && melhor.p;
}

// Para o gráfico: o value do fim de cada dia e o de agora no último.
function porDia(s, value, agora) {
  const l = s.filter((p, k) => p[2] > 0 && s[k + 1] && new Date(s[k + 1][0]).toDateString() !== new Date(p[0]).toDateString() &&
    new Date(p[0]).toDateString() !== new Date(agora).toDateString()).map((p) => [p[0], p[2]]);
  return l.concat([[agora, value]]);
}

// 24 h vem de dia.var (compararTotais): { value: {antes, depois, pct}, rap: {...} }. Sem base ou antes 0 → null.
function pct24(dia, campo) {
  const v = dia && dia.var && dia.var[campo];
  if (!v || !(num(v.antes) > 0) || !isFinite(Number(v.pct))) return null;
  return Number(v.pct);
}

// Disparo do item (selo de disparos.js: "▲ 52% RAP") em uma frase, para a ficha.
function fraseDisparo(selo) {
  const pc = /(\d+)% RAP/.exec(selo);
  if (pc) return 'O RAP subiu ' + pc[1] + '% em 24h. Pode voltar a cair: evite pagar esse preço.';
  if (/value/i.test(selo)) return 'O value subiu de repente. Pode voltar a cair: evite pagar esse preço.';
  if (/projected/i.test(selo)) return null;
  return 'A demanda subiu: está mais fácil de trocar.';
}

function paraPagina(o) {
  const { store, itens, totais, dia, agora } = o;
  const atual = porAsset(itens);
  const visto = lerVisto(store);
  const lista = visto ? mudancas(visto.itens, atual) : [];
  const base = visto && visto.base && visto.base.ate > agora ? visto.base : visto;
  const s = serieTotal(store, totais, agora, o.fonte);
  const p7 = ponto7d(s, agora);
  const per = periodoReal(dia && dia.base, agora);
  const disparos = {};
  const por = (o.disparos && o.disparos.por) || {};
  for (const id of Object.keys(atual)) {
    const f = por[id] ? fraseDisparo(String(por[id])) : null;
    if (f) disparos[id] = f;
  }
  return {
    desde: base ? base.data : null,
    // novos = o número na aba (itens que mudaram desde a última vez que ele abriu).
    novos: Object.keys(lista.reduce((m, x) => { m[x.id] = 1; return m; }, {})).length,
    mudou: base === visto ? lista : mudancas(base.itens, atual),
    serie: itens.length ? porDia(s, num(totais.value), agora) : [],
    per: per ? per.curto : '',
    r24: pct24(dia, 'rap'),
    v24: pct24(dia, 'value'),
    r7: p7 ? pct(p7[1], num(totais.rap)) : null,
    v7: p7 ? pct(p7[2], num(totais.value)) : null,
    disparos,
  };
}

module.exports = { paraPagina, gravarVisto };
