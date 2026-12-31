// Itens (v9): o que mudou hoje e ontem nos itens dele (aba "Mudou") e o total dos últimos
// 30 dias (gráfico do Tenho). A tela fica em html-inventario.js; aqui só saem os dados.
const analise = require('analise');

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

// O que mudou nos itens de um retrato (historico.js: { uaid: { rap, valorEfetivo, demanda } })
// para outro, do mais forte para o mais fraco. depois = null: compara com os itens de agora.
// Uma linha por dado: { id, nome, c: 'value' | 'rap' | 'dem', de, para }.
function mudancas(antes, depois, atual) {
  const l = [];
  for (const k of Object.keys(atual)) {
    const a = atual[k];
    const u = a.uaids.filter((x) => antes[x] && (!depois || depois[x]))[0];
    if (!u) continue;
    const r0 = antes[u];
    const r1 = depois ? depois[u] : null;
    const x = { id: k, nome: a.nome };
    const rap0 = num(r0.rap);
    const rap1 = r1 ? num(r1.rap) : a.rap;
    const v0 = num(r0.valorEfetivo);
    const v1 = r1 ? num(r1.valorEfetivo) : a.value;
    const d0 = r0.demanda != null ? num(r0.demanda) : -1;
    const d1 = r1 ? (r1.demanda != null ? num(r1.demanda) : -1) : a.demanda;
    const dv = a.temV ? Math.abs(pct(v0, v1)) : 0;
    const dr = Math.abs(pct(rap0, rap1));
    if (dv >= 0.05) l.push([dv, Object.assign({ c: 'value', de: v0, para: v1 }, x)]);
    if (dr >= 0.05) l.push([dr, Object.assign({ c: 'rap', de: rap0, para: rap1 }, x)]);
    if (d0 >= 0 && d1 >= 0 && d0 !== d1) l.push([0.01, Object.assign({ c: 'dem', de: analise.rotuloDemanda(d0), para: analise.rotuloDemanda(d1) }, x)]);
  }
  return l.sort((x, y) => y[0] - x[0]).map((x) => x[1]);
}

// Hoje = do último retrato de ontem até agora; ontem = do último de anteontem até o último de
// ontem. Sem o retrato da véspera, vale o primeiro do próprio dia.
function porDiaDoMes(store, atual, agora, fonte) {
  let h = [];
  try {
    h = (store.ler('historico_horario') || []).filter((s) => s && s.itens && s.fonte === fonte && s.data <= agora);
  } catch (e) {
    h = [];
  }
  const d = new Date(agora);
  d.setHours(0, 0, 0, 0);
  const hoje = d.getTime();
  d.setDate(d.getDate() - 1);
  const ontem = d.getTime();
  const ultimo = (ate) => h.filter((s) => s.data < ate).pop() || null;
  const primeiro = (de, ate) => h.filter((s) => s.data >= de && s.data < ate)[0] || null;
  const fimOntem = ultimo(hoje);
  const base = fimOntem || primeiro(hoje, agora);
  const baseOntem = ultimo(ontem) || primeiro(ontem, hoje);
  return {
    hoje: base ? mudancas(base.itens, null, atual) : [],
    ontem: baseOntem && fimOntem && fimOntem.data >= ontem ? mudancas(baseOntem.itens, fimOntem.itens, atual) : [],
  };
}

function chave(m) {
  return m.id + '|' + m.c + '|' + m.para;
}
// Chamado pela ponte `resumovisto` quando a aba Mudou abre: a bolinha some.
function gravarVisto(store, resumo, agora) {
  store.gravar(ARQ, { data: agora, vistos: ((resumo && resumo.hoje) || []).map(chave) });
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

// Para o gráfico: o value do fim de cada dia e o de agora no último.
function porDia(s, value, agora) {
  const l = s.filter((p, k) => p[2] > 0 && s[k + 1] && new Date(s[k + 1][0]).toDateString() !== new Date(p[0]).toDateString() &&
    new Date(p[0]).toDateString() !== new Date(agora).toDateString()).map((p) => [p[0], p[2]]);
  return l.concat([[agora, value]]);
}

// Widget: o value do começo dos 30 dias (o 1º ponto do gráfico do Tenho). null sem histórico. Só lê.
function base30(store, agora) {
  try {
    const d = store.ler(ARQ_TOTAL);
    const l = porDia((Array.isArray(d) ? d : []).filter((p) => p[0] >= agora - 31 * DIA), 0, agora);
    return l.length > 1 ? l[0][1] : null;
  } catch (e) {
    return null;
  }
}

function paraPagina(o) {
  const { store, itens, totais, agora } = o;
  const m = porDiaDoMes(store, porAsset(itens), agora, o.fonte);
  let vistos = [];
  try {
    vistos = (store.ler(ARQ) || {}).vistos || [];
  } catch (e) {
    vistos = [];
  }
  return {
    hoje: m.hoje,
    ontem: m.ontem,
    // O número na aba: as mudanças de hoje que ele ainda não viu.
    novos: m.hoje.filter((x) => vistos.indexOf(chave(x)) < 0).length,
    serie: itens.length ? porDia(serieTotal(store, totais, agora, o.fonte), num(totais.value), agora) : [],
  };
}

module.exports = { paraPagina, gravarVisto, base30 };
