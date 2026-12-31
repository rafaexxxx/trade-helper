// Ficha do item (v9; antes "Tela do item"): a janela que abre ao tocar num item em qualquer
// aba. A página pede os dados pela ponte (PONTE + 'cartao?id=<assetId>'); o
// Scriptable busca a página do item no Rolimon's (no toque, ou usa a que a fila
// da linha buscou há até CARTAO_CACHE_MIN), faz as contas aqui e devolve tudo
// pronto. A página só desenha.
// v6.11: a fila do painel.js busca as páginas por trás para a linha do
// Inventário (vendas/dia e Best Price) e guarda no iPhone (lerGuardados...).
//
// O que cada conta é:
// - Gráfico: RAP dos últimos CARTAO_DIAS dias (1 ponto por dia).
// - OP para dar | OP para pedir: réguas do veredito × demanda do item.
// - RAP se vender no Best: RAP + (Best − RAP) / 10 (regra do Roblox).
// - Demanda: do Rolimon's ou, sem ela, estimada pelas vendas.
const cfg = require('config');
const a = require('analise');
const api = require('api');

// ---------- Leitura da página do Rolimon's ----------
// Valor de "var <nome> = ...;" no script da página: objeto/lista (pelo par de
// chaves, respeitando textos entre aspas) ou número/texto até o ";".
// undefined = a variável não existe; null = existe, mas não deu para ler.
function extrairVar(texto, nome) {
  const m = new RegExp('var\\s+' + nome + '\\s*=\\s*').exec(texto);
  if (!m) return undefined;
  const i = m.index + m[0].length;
  const c = texto.charAt(i);
  if (c === '{' || c === '[') {
    let prof = 0;
    let aspas = null;
    let barra = false;
    for (let j = i; j < texto.length; j++) {
      const ch = texto.charAt(j);
      if (aspas) {
        if (barra) barra = false;
        else if (ch === '\\') barra = true;
        else if (ch === aspas) aspas = null;
        continue;
      }
      if (ch === '"' || ch === "'") aspas = ch;
      else if (ch === '{' || ch === '[') prof++;
      else if (ch === '}' || ch === ']') {
        prof--;
        if (prof === 0) {
          try {
            return JSON.parse(texto.slice(i, j + 1));
          } catch (e) {
            return null;
          }
        }
      }
    }
    return null;
  }
  let fim = texto.length;
  for (const sep of [';', '\n', '<']) {
    const k = texto.indexOf(sep, i);
    if (k >= 0 && k < fim) fim = k;
  }
  const bruto = texto.slice(i, fim).trim().replace(/^["']|["']$/g, '');
  const n = Number(bruto);
  return bruto !== '' && isFinite(n) ? n : bruto || null;
}

// Série [[tempo em ms, RAP], ...] do history_data, em ordem de tempo.
// Aceita { timestamp: [...], rap: [...] } (o formato visto no iPhone) ou [[t, rap], ...].
function serieDoHistorico(h) {
  const s = [];
  function por(t, v) {
    t = Number(t);
    v = Number(v);
    // RAP 0, -1 ou vazio (null vira 0) = ponto sem dado: fica de fora.
    if (!(t > 0) || !(v > 0)) return;
    s.push([t < 1e12 ? t * 1000 : t, v]);
  }
  if (Array.isArray(h)) {
    for (const p of h) if (Array.isArray(p)) por(p[0], p[1]);
  } else if (h && typeof h === 'object') {
    const tempos = h.timestamp || h.timestamps || h.time || h.t;
    const raps = h.rap || h.raps;
    if (!Array.isArray(tempos) || !Array.isArray(raps)) return null;
    const n = Math.min(tempos.length, raps.length);
    for (let k = 0; k < n; k++) por(tempos[k], raps[k]);
  } else {
    return null;
  }
  s.sort((x, y) => x[0] - y[0]);
  return s.length ? s : null;
}

// v6.10: 1 ponto por dia (o último de cada dia, no fuso do iPhone). Os dias
// recentes vêm com vários pontos, e a linha ficava serrilhada no fim.
function porDia(serie) {
  const mapa = {};
  const ordem = [];
  for (const p of serie) {
    const d = new Date(p[0]);
    const k = d.getFullYear() + '-' + d.getMonth() + '-' + d.getDate();
    if (!(k in mapa)) ordem.push(k);
    mapa[k] = p;
  }
  return ordem.map((k) => mapa[k]);
}

// Últimos `dias` (com o ponto anterior, para a linha começar na borda).
function recortar(serie, dias) {
  const desde = Date.now() - dias * 86400000;
  let ini = serie.findIndex((p) => p[0] >= desde);
  if (ini < 0) ini = serie.length - 1;
  if (ini > 0) ini--;
  return serie.slice(ini);
}

// Último best price da lista do history_data (se houver).
function ultimoBest(h) {
  const l = h && !Array.isArray(h) && typeof h === 'object' ? h.best_price : null;
  if (!Array.isArray(l)) return null;
  for (let k = l.length - 1; k >= 0; k--) if (Number(l[k]) > 0) return Number(l[k]);
  return null;
}

// ---------- Contas ----------
// v6.10: demanda estimada pelas vendas por dia (só quando o Rolimon's não tem
// demanda, o que acontece com item sem value). CARTAO_DEMANDA_VENDAS = limites
// de Baixa, Normal, Alta e Incrível; abaixo do primeiro = Terrível.
function demandaPorVendas(v) {
  const limites = cfg.CARTAO_DEMANDA_VENDAS;
  let d = 0;
  for (const l of limites) if (v >= l) d++;
  return d;
}

// OP do item sobre o value base (value; sem value = RAP).
// dar = quanto pagar a mais para PEGAR o item (seu upgrade);
// pedir = quanto pedir a mais quando você DÁ o item (seu downgrade).
// v6.12: a conta ficou pura (R = reguaOp()) porque também roda na página do
// Avaliar (injetada por toString: não pode usar nada de fora dela).
function opFaixas(base, demanda, R) {
  var mult = R.mult && typeof R.mult[demanda] === 'number' ? R.mult[demanda] : 1;
  // RG-15: nunca menos que o OP mínimo (ninguém aceita 0%).
  var dar = [R.dar[0], Math.max(R.dar[0], R.dar[1] * mult)];
  var pedir = [R.pedir[0] * mult, R.pedir[1] * mult];
  function robux(l) {
    return l.map(function (p) {
      var r = (base * p) / 100;
      return base >= 1000 ? Math.round(r / 10) * 10 : Math.round(r);
    });
  }
  return { base: base, mult: mult, dar: { pct: dar, robux: robux(dar) }, pedir: { pct: pedir, robux: robux(pedir) } };
}

// As mesmas faixas do Plano, dos Anúncios e do Sniper (ALVOS_*): antes a ficha
// dizia "pedir 7–12%" e o Plano, 9,5–12%.
function reguaOp() {
  return {
    dar: [cfg.ALVOS_UP_OP_MIN_PCT, cfg.ALVOS_UP_OP_MAX_PCT],
    pedir: [cfg.ALVOS_DOWN_MIN_PCT, cfg.ALVOS_DOWN_MAX_PCT],
    mult: cfg.CARTAO_OP_DEMANDA_MULT || {},
  };
}

function opDoItem(base, demanda) {
  return opFaixas(base, demanda, reguaOp());
}

function kb(texto) {
  return Math.round((texto.length / 1024) * 10) / 10;
}

// v6.11: a parte que sai da página do Rolimon's, separada para servir também a
// linha do Inventário (e ser guardada no iPhone). Nunca lança erro.
// { id, em, paginaOk, status, erroPagina, best, vendasDia, serie, diag, faltou }
async function lerPagina(assetId) {
  const id = String(assetId);
  const pag = { id, em: Date.now(), paginaOk: false, status: 0, erroPagina: null, best: null, vendasDia: null, serie: null, diag: [], faltou: [] };
  let texto = null;
  try {
    const p = await api.buscarPaginaItem(id);
    texto = p.texto;
    pag.paginaOk = true;
    pag.status = p.status;
    pag.diag.push("Rolimon's HTTP " + p.status + ' · ' + kb(texto) + ' KB · ' + p.ms + ' ms');
  } catch (e) {
    pag.status = e.status || 0;
    pag.erroPagina = e.message || String(e);
    pag.diag.push("Rolimon's: " + pag.erroPagina);
    return pag;
  }

  const hist = extrairVar(texto, 'history_data');
  const det = extrairVar(texto, 'item_details_data');
  const vend = extrairVar(texto, 'avg_daily_sales_volume_30_days');

  // Best price: item_details_data, depois o "best_price": N da página, depois o histórico.
  let best = det && typeof det === 'object' && !Array.isArray(det) ? Number(det.best_price) : NaN;
  if (!(best > 0)) {
    const m = /"best_price"\s*:\s*(\d+)/.exec(texto);
    best = m ? Number(m[1]) : NaN;
  }
  if (!(best > 0)) best = ultimoBest(hist) || NaN;
  if (best > 0) pag.best = best;

  if (typeof vend === 'number' && vend >= 0) pag.vendasDia = Math.round(vend * 100) / 100;
  else pag.faltou.push('vendas/dia (' + (vend === undefined ? 'variável sumiu' : 'formato: ' + String(vend).slice(0, 30)) + ')');

  const serie = serieDoHistorico(hist);
  if (serie && serie.length >= 2) {
    const dias = porDia(serie);
    pag.serie = recortar(dias, cfg.CARTAO_DIAS);
    pag.diag.push('histórico ' + serie.length + ' pontos, ' + dias.length + ' dias (' + pag.serie.length + ' no gráfico)');
  } else {
    const chaves = hist && typeof hist === 'object' ? Object.keys(hist).slice(0, 12).join(', ') : String(hist);
    pag.faltou.push('histórico (' + (hist === undefined ? 'variável sumiu' : 'campos: ' + chaves) + ')');
  }
  // DD-5: página sem vendas/dia E sem Best (HTML mudou, página de desafio etc.) não
  // conta como lida: o guardado anterior fica e a fila tenta de novo em CARTAO_FALHA_H.
  if (pag.vendasDia == null && !(pag.best > 0)) {
    pag.paginaOk = false;
    pag.erroPagina = 'página sem vendas/dia nem Best';
    pag.diag.push("Rolimon's: " + pag.erroPagina);
  }
  return pag;
}

// Monta os dados da tela de um item. Nunca lança erro: o que faltar vai em
// `faltou` (a tela mostra "sem dado" naquele bloco) e o resumo vai em `diag`.
// v6.11: `pag` = o que lerPagina devolveu (buscado agora ou guardado); sem ele,
// a página é buscada aqui.
async function carregar(assetId, rolimons, pag) {
  const id = String(assetId);
  const linha = rolimons ? rolimons[id] : null;
  const rap = Array.isArray(linha) && typeof linha[2] === 'number' && linha[2] >= 0 ? linha[2] : null;
  const value = Array.isArray(linha) && typeof linha[3] === 'number' && linha[3] > 0 ? linha[3] : null;
  const demCatalogo = Array.isArray(linha) && typeof linha[5] === 'number' ? linha[5] : -1;
  const base = value != null ? value : rap;
  const res = {
    id,
    em: Date.now(),
    op: null,
    semValue: value == null,
    // v7.0: o value vai para a linha embaixo do nome ("Value N · RAP N").
    value,
    rap,
    vendasN: -1,
    demandaN: -1,
    demanda: null,
    demandaEstimada: false,
    best: null,
    bestFonte: null,
    depois: null,
    vendasDia: null,
    serie: null,
    dias: cfg.CARTAO_DIAS,
    faltou: [],
    diag: [],
    paginaOk: false,
  };

  if (!pag) pag = await lerPagina(id);
  res.paginaOk = !!pag.paginaOk;
  if (pag.erroPagina) res.erroPagina = pag.erroPagina;
  res.diag = res.diag.concat(pag.diag || []);
  res.faltou = res.faltou.concat(pag.faltou || []);
  if (pag.best > 0) {
    res.best = pag.best;
    res.bestFonte = "Rolimon's";
  }
  if (typeof pag.vendasDia === 'number') res.vendasDia = pag.vendasDia;
  if (pag.serie && pag.serie.length >= 2) res.serie = pag.serie;

  // Reserva do Best Price: Roblox.
  if (!res.best) {
    try {
      const r = await api.buscarMenorPreco(id);
      res.best = r.preco;
      res.bestFonte = 'Roblox';
      res.diag.push('Best Price pelo Roblox · ' + r.ms + ' ms');
    } catch (e) {
      res.faltou.push('Best Price (' + (e.message || e) + ')');
    }
  }
  if (res.best && rap != null) res.depois = Math.round(rap + (res.best - rap) / 10);

  // Demanda: a do Rolimon's; sem ela, a estimada pelas vendas por dia.
  // vendasN (mesma escala 0..4) só colore as vendas por dia na tela.
  if (res.vendasDia != null) res.vendasN = demandaPorVendas(res.vendasDia);
  let dem = demCatalogo;
  if (dem < 0 && res.vendasDia != null) {
    dem = res.vendasN;
    res.demandaEstimada = true;
  }
  res.demandaN = dem;
  res.demanda = dem >= 0 ? a.rotuloDemanda(dem) : null;
  if (base > 0) res.op = opDoItem(base, dem);

  if (res.faltou.length) res.diag.push('faltou: ' + res.faltou.join('; '));
  return res;
}

// ---------- v6.11: o que fica guardado no iPhone (dados/cartoes.json) ----------
// { v: 1, itens: { <assetId>: { p, b, semRbx } } }
// p = a página do Rolimon's lida (lerPagina, só quando respondeu);
// b = { em, preco, fonte } = o último Best Price (do Rolimon's ou do Roblox);
// semRbx = quando o Roblox respondeu sem preço (item clássico ou ninguém vendendo).
const ARQ = 'cartoes';

function lerGuardados(store) {
  let g = null;
  try {
    g = store.ler(ARQ);
  } catch (e) {
    g = null;
  }
  if (!g || g.v !== 1 || !g.itens || typeof g.itens !== 'object') g = { v: 1, itens: {} };
  // Tira o que não aparece há CARTAO_LINHA_GUARDA_DIAS (itens trocados).
  const limite = Date.now() - cfg.CARTAO_LINHA_GUARDA_DIAS * 86400000;
  for (const id of Object.keys(g.itens)) {
    const e = g.itens[id] || {};
    const ultimo = Math.max((e.p && e.p.em) || 0, (e.b && e.b.em) || 0, e.semRbx || 0, e.pf || 0);
    if (ultimo < limite) delete g.itens[id];
  }
  return g;
}

function gravarGuardados(store, g) {
  store.gravar(ARQ, g);
}

function entrada(g, id) {
  id = String(id);
  if (!g.itens[id]) g.itens[id] = {};
  return g.itens[id];
}

// Guarda a página lida (só quando respondeu). O Best dela vira o Best da linha.
function guardarPagina(g, pag) {
  if (!pag || !pag.paginaOk) return;
  const e = entrada(g, pag.id);
  e.p = { id: pag.id, em: pag.em, paginaOk: true, status: pag.status, best: pag.best, vendasDia: pag.vendasDia, serie: pag.serie, diag: pag.diag, faltou: pag.faltou };
  if (pag.best > 0) e.b = { em: pag.em, preco: pag.best, fonte: "Rolimon's" };
  delete e.pf;
}

// DD-5: a página falhou (ou veio sem dado): e.p fica como estava; pf = quando falhou,
// para a fila das linhas só tentar de novo daqui a CARTAO_FALHA_H horas.
const CARTAO_FALHA_H = cfg.CARTAO_LINHA_FALHA_H || 3;
function marcarFalhaPagina(g, id) {
  entrada(g, id).pf = Date.now();
}

function guardarBest(g, id, preco, fonte) {
  if (!(preco > 0)) return;
  entrada(g, id).b = { em: Date.now(), preco, fonte };
}

// A página guardada, se tiver até `maxMin` minutos (para a tela do item abrir na hora).
function paginaGuardada(g, id, maxMin) {
  const e = g.itens[String(id)];
  const p = e && e.p;
  if (!p || Date.now() - p.em > maxMin * 60000) return null;
  const min = Math.max(0, Math.round((Date.now() - p.em) / 60000));
  return Object.assign({}, p, { diag: ['página guardada há ' + min + ' min (' + ((p.diag || [])[0] || '') + ')'].concat((p.diag || []).slice(1)) });
}

// "15/dia", "2,5/dia", "0,25/dia".
function fmtVendas(v) {
  const casas = v >= 10 ? 0 : v >= 1 ? 1 : 2;
  return String(Number(v.toFixed(casas))).replace('.', ',') + '/dia';
}

// O que a linha do Inventário mostra. Usa o último guardado, mesmo velho
// (decisão do Rafael); sem nada guardado = null (a linha fica como antes).
// c = cor pela mesma escala da demanda (0 terrível .. 4 incrível).
function linha(g, id) {
  const e = g.itens[String(id)];
  if (!e) return null;
  const v = e.p && typeof e.p.vendasDia === 'number' ? e.p.vendasDia : null;
  const b = e.b && e.b.preco > 0 ? e.b.preco : null;
  if (v == null && b == null) return null;
  const n = v != null ? demandaPorVendas(v) : -1;
  return {
    v,
    c: n === 0 ? 'neg' : n === 1 ? 'warn' : n >= 3 ? 'pos' : '',
    tv: v != null ? fmtVendas(v) : null,
    tb: b != null ? a.fmtNum(b) : null,
    // v7.5: o Best em número, para o Perfil comparar com o RAP (roxo quando acima).
    b,
  };
}

// Mapa { assetId: linha } dos itens de uma lista (para desenhar na abertura).
function linhas(g, itens) {
  const r = {};
  for (const i of itens || []) {
    const id = String(i.assetId);
    if (id in r) continue;
    const l = linha(g, id);
    if (l) r[id] = l;
  }
  return r;
}

// ---------- v7.9: régua de giro em TODAS as telas ----------
// A régua que o Rafael decidiu em 30/11 (config ANUNCIO_GIRO_*): vendas/dia ×
// value base do item. 'pos' = verde (gira), 'neg' = vermelho (trava), 'cin' =
// cinza (o meio); null = sem vendas. Antes (até a v7.8) o Perfil, o Avaliar e a
// tela do item pintavam as vendas pela escala da demanda, e o Plano por outra
// conta: o mesmo item ficava com três cores.
// ATENÇÃO: é injetada na página (toString): não usa nada de fora dela.
function giroCor(v, base, G) {
  if (v == null || !G || !G.verdeAte) return null;
  base = base > 0 ? base : 0;
  var verde = base <= G.verdeAte[0] ? G.verdeVendas[0] : base <= G.verdeAte[1] ? G.verdeVendas[1] : G.verdeVendas[2];
  if (v >= verde) return 'pos';
  if (v < (base < G.vermelhoValue ? G.vermelhoVendas[0] : G.vermelhoVendas[1])) return 'neg';
  return 'cin';
}

// Parâmetros da régua (padrões se o config.js for antigo). Usados pelos Anúncios
// (PA.giro), pelo Avaliar (P.giro), pelo Perfil e pela tela do item.
function parametrosGiro(c) {
  c = c || cfg;
  return {
    verdeAte: c.ANUNCIO_GIRO_VERDE_ATE || [5000, 15000],
    verdeVendas: c.ANUNCIO_GIRO_VERDE_VENDAS || [3, 2, 1],
    vermelhoValue: c.ANUNCIO_GIRO_VERMELHO_VALUE != null ? c.ANUNCIO_GIRO_VERMELHO_VALUE : 20000,
    vermelhoVendas: c.ANUNCIO_GIRO_VERMELHO_VENDAS || [1, 0.3],
    riscoPct: c.ANUNCIO_RISCO_VALUE_PCT != null ? c.ANUNCIO_RISCO_VALUE_PCT : 15,
  };
}

// ---------- v9: nota do item (config NOTA_ITEM) ----------
// Uma função só para Anúncios, Ideias, Caçar donos e notificações. i = item do catálogo
// (avaliador.itemDoCatalogo); vendas = por dia; best = Best Price; fama = quantas pessoas
// pedem o item nos anúncios (null = sem dado, 0 ponto). Volta os pontos (negativo = não
// receber) ou null enquanto as vendas não chegam (não julga antes do dado).
// Projected e demanda Terrível: −9 sempre.
// ATENÇÃO: é injetada na página (toString): não usa nada de fora dela.
function notaItem(i, vendas, best, fama, N) {
  if (i.projected || i.dem === 0) return -9;
  if (vendas == null) return null;
  var preco = i.value > 0 ? i.value : i.rap;
  var V = N.VENDAS[preco <= N.PRECO[0] ? 0 : preco < N.PRECO[1] ? 1 : 2];
  var k = 0;
  while (k < V.CORTES.length && vendas >= V.CORTES[k]) k++;
  var n = V.PONTOS[k] + (N.DEMANDA[i.dem] || 0);
  if (fama >= N.FAMA_CORTES[1]) n += N.FAMA_PONTOS[1];
  else if (fama >= N.FAMA_CORTES[0]) n += N.FAMA_PONTOS[0];
  if (i.tend === 3) n += N.SUBINDO;
  else if (i.tend === 0) n += N.CAINDO;
  if (i.value > 0 && i.value >= (1 + N.riscoPct / 100) * Math.max(i.rap || 0, best || 0)) n += N.INFLADO;
  return n;
}
function parametrosNota(c) {
  return Object.assign({ riscoPct: parametrosGiro(c).riscoPct }, (c || cfg).NOTA_ITEM);
}

// ---------- v7.9: ícones S1 (bolinha cheia com o desenho por cima) ----------
// Regra da etapa 1.5: ícone sozinho só nas ações universais e nos selos que a
// mesma tela explica com palavra; ícone + palavra curta em títulos, chips,
// botões, blocos e estados; nunca ícone no lugar de número.
// Desenhos 24×24 em traço (stroke = currentColor).
const ICONES = {
  up: 'M5 17 12 11.5 19 17M12 17V3.5M8 7.5l4-4 4 4',
  down: 'M5 17 12 11.5 19 17M12 17V3.5M8 7.5l4 4 4-4',
  cubo: 'M12 2.8 20 7.2v9.6L12 21.2 4 16.8V7.2zM4 7.2l8 4.4 8-4.4M12 11.6v9.6',
  mochila: 'M6 10a6 6 0 0 1 12 0v9.5a1.5 1.5 0 0 1-1.5 1.5h-9A1.5 1.5 0 0 1 6 19.5zM9.5 4.6V4a2.5 2.5 0 0 1 5 0v.6M9 14.5h6v3.5H9z',
  ordem: 'M4 6h10M4 12h7M4 18h4M18 4.5v15M14.5 16l3.5 3.5 3.5-3.5',
  todos: 'M3.5 3.5h7v7h-7zM13.5 3.5h7v7h-7zM3.5 13.5h7v7h-7zM13.5 13.5h7v7h-7z',
  gauge: 'M3.5 17.5a8.5 8.5 0 0 1 17 0M12 17.5l5.6-6.7',
  parado: 'M3.5 17.5a8.5 8.5 0 0 1 17 0M12 17.5 6.4 10.8',
  ampulheta: 'M6 3h12M6 21h12M7.5 3c0 5 4.5 6 4.5 9s-4.5 4-4.5 9M16.5 3c0 5-4.5 6-4.5 9s4.5 4 4.5 9',
  trade: 'M14 3.5h6.5V10M20.5 3.5 11 13M18 14v5a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 4 19V7.5A1.5 1.5 0 0 1 5.5 6H10',
  check: 'M2.5 12.5 7 17 16.5 7M11.5 16l1 1L21.5 7',
  cadeado: 'M5 11h14v10H5zM8 11V7.5a4 4 0 0 1 8 0V11',
  alerta: 'M12 4v10M12 18.5v.5',
  info: 'M12 11v7M12 6.5v.5',
  lapis: 'M4 20l4-1L19 8l-3-3L5 16zM14 7l3 3',
  troca: 'M4 8h15M15 4.5 19 8l-4 3.5M20 16H5M9 12.5 5 16l4 3.5',
  tema: 'M12 3a9 9 0 1 0 0 18zM12 3a9 9 0 0 1 0 18',
  ajuda: 'M9.4 9.4a2.6 2.6 0 1 1 3.7 2.4c-.7.3-1.1.9-1.1 1.7v.6M12 17.2v.3',
  varinha: 'M4 20 15 9M14 4v3M19.5 9.5h-3M18 6l-2 2M10 5.5h2',
  sobe: 'M12 19.5V5M6.5 10.5 12 5l5.5 5.5',
  desce: 'M12 4.5V19M6.5 13.5 12 19l5.5-5.5',
  lixo: 'M4.5 7h15M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13',
};

// <span class="s1"> com o desenho. cor = classe de cor (pos, neg, warn, cin) ou
// '' (cor do texto); px = tamanho (16, 20 ou 24); rotulo = aria-label (ícone
// sozinho) ou '' quando a palavra está ao lado.
function ic(nome, cor, px, rotulo) {
  const d = ICONES[nome];
  if (!d) return '';
  return '<span class="s1' + (cor ? ' ' + cor : '') + (px ? ' s' + px : '') + '"' +
    (rotulo ? ' role="img" aria-label="' + String(rotulo).replace(/"/g, '&quot;') + '"' : ' aria-hidden="true"') +
    '><svg viewBox="0 0 24 24"><path d="' + d + '"/></svg></span>';
}

// v8.13.0 (GL-1): ícone do Robux (hexágono em traço, currentColor), no lugar de "R$".
// UM helper só: a página lê window.TH_RBX (html-script.js) e a Ajuda usa RBX direto.
const RBX = '<svg class="rbx" viewBox="0 0 24 24" role="img" aria-label="Robux"><path d="M12 2.8 20.2 7.4v9.2L12 21.2 3.8 16.6V7.4zM12 8.2l3.2 1.8v4L12 15.8 8.8 14v-4z"/></svg>';

// ---------- Página ----------
// v7.8: ícone de alvo (mira), usado na tela do item, nos Anúncios e no Mais.
// currentColor: quem usa escolhe a cor.
const MIRA = '<svg class="mira" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="5.6" fill="none" stroke="currentColor" stroke-width="1.7"/>' +
  '<circle cx="8" cy="8" r="2.6" fill="none" stroke="currentColor" stroke-width="1.7"/><circle cx="8" cy="8" r="0.9" fill="currentColor"/>' +
  '<path d="M8 0.6v3.2M8 12.2v3.2M0.6 8h3.2M12.2 8h3.2" stroke="currentColor" stroke-width="1.7"/></svg>';

// A ficha do item e "Quem quer" (v9, desenho guia-trade/prototipos/app-completo.html): uma
// janela no meio da tela, desenhada na página (paginaItem). Todas as abas usam a mesma.
function tela() {
  return '<div id="ti-fundo" class="fundo oculto"></div><div id="ti-folha" class="folha oculto" role="dialog" aria-modal="true"></div>';
}

function css() {
  return `
.ti{position:fixed;top:0;left:0;right:0;bottom:0;z-index:45;overflow-y:auto;-webkit-overflow-scrolling:touch;overscroll-behavior:contain;background:var(--bg);color:var(--fg)}
html.ti-aberta,html.ti-aberta body{overflow:hidden}
.ti-barra{display:flex;align-items:center;gap:12px;max-width:640px;margin:0 auto;padding:max(16px,env(safe-area-inset-top)) 16px 0}
.ti-titulo{flex:1;min-width:0;display:flex;align-items:center;gap:10px}
/* Telas cheias (.ti): Diário, Ver donos e o rodapé da Ajuda. */
.ti-pe{position:fixed;left:0;right:0;bottom:0;z-index:3;padding:10px 16px max(12px,env(safe-area-inset-bottom));background:var(--bg);border-top:1px solid var(--borda)}
.ti-voltar{display:block;width:100%;max-width:640px;height:46px;margin:0 auto;padding:0 18px;border:0;border-radius:23px;background:none;box-shadow:inset 0 0 0 1.5px var(--fio);font-size:16px;font-weight:700;-webkit-tap-highlight-color:transparent}
.ti-voltar:active{opacity:.7}
.ti-titulo b{min-width:0;font-size:16px;font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.ti-corpo{display:flex;flex-direction:column;gap:12px;max-width:640px;margin:0 auto;padding:max(16px,env(safe-area-inset-top)) 16px calc(96px + env(safe-area-inset-bottom))}
/* ===== Ficha do item e "Quem quer" (janela por cima das outras) ===== */
#ti-fundo{z-index:46}
#ti-folha{z-index:47}
.ic-t{display:flex;align-items:center;gap:14px;margin-bottom:8px}
.ic-t .an-q{flex:none;width:84px}
.ic-t strong{flex:1;min-width:0;font-size:22px;line-height:27px;font-weight:800;overflow-wrap:anywhere}
.ic-t strong small{display:block;font-size:15px;line-height:19px;font-weight:500;color:var(--sub)}
.ic-t .mais{align-self:flex-start}
#ti-folha .mais .an-i{width:17px;height:17px}
.ic-lin{display:flex;align-items:center;justify-content:space-between;gap:10px;width:100%;min-height:31px;margin:0;padding:0;border:0;background:none;color:#b9bec6;text-align:left}
.ic-lin>span{display:flex;align-items:center;gap:5px;font-weight:700;color:var(--fg);text-align:right}
.ic-lin i{font-style:normal}
.ic-lin .an-i{width:16px;height:16px}
.ic-lin>.v{color:var(--rap)}
.ic-lin>.pos{color:var(--pos)}.ic-lin>.neg{color:var(--neg)}.ic-lin>.sub{color:var(--sub)}
button.ic-lin:active{opacity:.6}
#ti-folha h3.ic-g{justify-content:flex-start;gap:8px;margin:12px 0 -22px}
#ti-folha .graf{height:84px}
.ic-vazio{display:flex;align-items:center;justify-content:space-between;gap:10px;min-height:84px;margin:24px 0 16px;font-size:14px;line-height:19px;color:var(--sub)}
.ic-vazio .an-osso{flex:1}
.ic-vazio .btn{flex:none}
#ti-folha h3.ic-k{margin:0}
.ic-k button{height:46px;padding:0 15px;border:0;border-radius:23px;background:none;box-shadow:inset 0 0 0 1.5px var(--fio);color:#b9bec6;font-size:16px;font-weight:700}
.ic-k [aria-pressed=true]{background:var(--fundo-roxo);box-shadow:inset 0 0 0 1.5px var(--roxo);color:#fff}
#ti-folha .an-fim{margin-top:8px}
/* O que o desenho não mostra, recolhido no fim. */
.ic-mais summary{display:flex;align-items:center;justify-content:center;height:44px;margin-top:4px;color:var(--sub);font-size:15px;font-weight:600;list-style:none;-webkit-tap-highlight-color:transparent}
.ic-mais summary::-webkit-details-marker{display:none}
.ic-mais p.t{margin:0 0 8px;font-size:15px;line-height:20px}
.ic-mais .btn{padding:0 8px;text-decoration:none}
.ic-mais .an-fim{grid-template-columns:1fr 1fr}
.ic-voa{position:fixed;z-index:48;margin:0;pointer-events:none;transform-origin:0 0;object-fit:contain;border-radius:0;background:none}
#diag-cartao{white-space:pre-wrap;overflow-wrap:anywhere}
`;
}

// Roda na página (injetada por toString: não pode usar nada de fora dela).
// window.thItem.abrir({ id, uaid, nome, de, remover }): uaid = a cópia tocada; de = a foto
// tocada (ela voa até a ficha); remover = função (só no Avaliar). O resto a ficha busca:
// window.thAN (itens dele, conselho, anúncios), window.thItens (hold, mudanças) e a ponte.
function paginaItem(PONTE, G) {
  // { id, o, res: resposta da ponte, erro, quem: vista "Quem quer", mais: detalhes abertos }.
  var F = null;
  var timer = null;
  function $(id) { return document.getElementById(id); }
  function pct(p) { return (Math.round(p * 10) / 10).toLocaleString('pt-BR'); }
  function faixa(l, f) { return l[0] === l[1] ? f(l[0]) : f(l[0]) + '–' + f(l[1]); }
  // "2,6/dia" (mesmo formato do resto do app).
  function vendasTxt(v) {
    var casas = v >= 10 ? 0 : v >= 1 ? 1 : 2;
    return String(Number(v.toFixed(casas))).replace('.', ',') + '/dia';
  }

  function lin(rot, valor, cls) {
    return '<p class="ic-lin">' + rot + '<span' + (cls ? ' class="' + cls + '"' : '') + '>' + valor + '</span></p>';
  }

  // O que a ficha sabe do item agora: os dados dele no catálogo, por cima o que a ponte
  // trouxe. meu = a cópia tocada (ou a primeira livre), com hold, conselho e riscos.
  function juntar() {
    var A = window.thAN;
    var meus = A.carteira().filter(function (i) { return i.id === F.id; });
    var meu = meus.filter(function (i) { return i.uaid === String(F.o.uaid); })[0] || meus.filter(function (i) { return !i.hold; })[0] || meus[0] || null;
    var cat = itemDoCatalogo(TH_D.catalogo, F.id);
    var i = Object.assign({ id: F.id, nome: F.o.nome || 'Item ' + F.id, rap: null, value: null, dem: -1 }, cat, meu);
    var ln = A.linha(F.id) || {};
    var r = F.res && !F.res.erro ? F.res : null;
    var x = { i: i, meu: meu, n: meus.length, r: r, best: ln.b > 0 ? ln.b : null, vendas: ln.v != null ? ln.v : null, demanda: i.dem >= 0 ? A.P.demandaCurta[i.dem] : '' };
    if (r) {
      if (r.rap != null) i.rap = r.rap;
      if (r.value != null) i.value = r.value;
      if (r.best) x.best = r.best;
      if (r.vendasDia != null) x.vendas = r.vendasDia;
      if (r.demanda) x.demanda = r.demanda + (r.demandaEstimada ? ' (pelas vendas)' : '');
    }
    return x;
  }
  // Item que ele NÃO tem: pegar ou evitar, pela régua dele (giro, demanda, value contra RAP
  // e Best). Sem vendas = sem palpite.
  function decidirPegar(x) {
    var i = x.i;
    if (i.projected) return ['Evitar', 'Projected: o RAP está inflado.'];
    if (i.value != null && i.value >= (1 + G.riscoPct / 100) * Math.max(i.rap || 0, x.best || 0)) return ['Evitar', 'Value bem acima do RAP e do Best: pode cair.'];
    var cor = x.vendas != null ? giroCor(x.vendas, i.value != null ? i.value : i.rap, G) : null;
    var dem = x.r.demandaN;
    if (!cor) return null;
    if (cor === 'neg' || dem === 0) return ['Evitar', 'Vende pouco: pode ficar parado com você.'];
    if (cor === 'pos' && dem >= 2) return ['Bom de pegar', 'Gira bem e tem demanda.'];
    return ['Dá para pegar', 'Giro ou demanda no meio: só com a conta boa.'];
  }

  // O que o desenho não mostra: conselho, alertas, mudanças em 24 h, venda no Best, OP e links.
  function maisHtml(x) {
    var A = window.thAN;
    var I = window.thItens.info;
    var i = x.i;
    var r = x.r;
    var h = '';
    var c = x.meu ? (x.meu.cons ? [x.meu.cons.n, x.meu.cons.t] : null) : r ? decidirPegar(x) : null;
    if (c) h += '<p class="t"><b>' + c[0] + '</b>: ' + A.esc(c[1]) + '</p>';
    var m = (x.meu && I.menu[x.meu.uaid]) || { a: [], m: [] };
    var av = m.a.map(function (y) { return y[0]; });
    // Os riscos que o conselho não disse.
    if (x.meu && x.meu.rk.indexOf('giro vermelho') >= 0 && !/giro vermelho/i.test(c ? c[1] : '')) av.push('Giro vermelho: o item está parado');
    if (x.meu && x.meu.rk.indexOf('pode cair') >= 0 && !/pode cair/i.test(c ? c[1] : '')) av.push('Pode cair: value bem acima do RAP e do Best');
    var disp = window.thItens.disparos[F.id];
    if (disp) av.push(disp);
    av.forEach(function (t) { h += '<p class="t">' + A.esc(t) + '</p>'; });
    if (m.m.length) h += '<p class="t"><b>' + A.esc(I.tituloMud || 'Mudanças') + '</b>: ' + m.m.map(function (y) { return A.esc(y[0]); }).join('; ') + '</p>';
    else if (i.rap24 || i.val24) {
      h += (i.val24 && fmtVar(i.val24) ? lin('Value em 24h', fmtVar(i.val24), i.val24 > 0 ? 'pos' : 'neg') : '') + (i.rap24 && fmtVar(i.rap24) ? lin('RAP em 24h', fmtVar(i.rap24), i.rap24 > 0 ? 'pos' : 'neg') : '');
    }
    if (r && r.depois != null && r.rap != null) {
      var dif = r.depois - r.rap;
      // Só tem cor se a diferença importa (1% do RAP ou 10 Robux).
      var vale = Math.abs(dif) >= 10 || (r.rap > 0 && Math.abs(dif) / r.rap >= 0.01);
      h += lin('RAP se vender no Best', A.ic('x') + fmtNum(r.depois), !vale ? 'sub' : dif > 0 ? 'pos' : 'neg');
    }
    if (r && r.op) {
      h += lin('OP para pedir', faixa(r.op.pedir.pct, pct) + '%, +' + faixa(r.op.pedir.robux, fmtNum), 'pos') +
        lin('OP para dar', faixa(r.op.dar.pct, pct) + '%, +' + faixa(r.op.dar.robux, fmtNum), 'neg');
      var aj = Math.round((r.op.mult - 1) * 100);
      if (aj || r.semValue) h += '<p class="t sub">OP' + (aj ? ' ' + (aj > 0 ? '+' : '−') + Math.abs(aj) + '% pela demanda' : '') + (r.semValue ? (aj ? ',' : '') + ' sobre o RAP (item sem value)' : '') + '.</p>';
    }
    if (r && r.serie && r.serie.length > 1) {
      var vs = r.serie.map(function (p) { return p[1]; });
      h += lin('Maior e menor RAP', fmtNum(Math.max.apply(null, vs)) + ' · ' + fmtNum(Math.min.apply(null, vs)));
    }
    var ex = [];
    if (i.serial) ex.push('#' + i.serial);
    if (i.sigla) ex.push(i.sigla);
    if (i.hyped) ex.push('Hyped');
    if (i.rare) ex.push('Rare');
    if (i.fora) ex.push('Fora do Rolimon\'s');
    if (ex.length) h += lin('Sobre o item', A.esc(ex.join(' · ')));
    return '<details class="ic-mais"' + (F.mais ? ' open' : '') + '><summary>Mais detalhes</summary>' + h +
      '<div class="an-fim"><a class="btn sec" href="https://www.rolimons.com/item/' + encodeURIComponent(F.id) + '">Ver no Rolimon\'s</a><a class="btn sec" href="https://www.roblox.com/catalog/' + encodeURIComponent(F.id) + '">Ver no Roblox</a></div></details>';
  }

  function graficoHtml(r) {
    var T = window.thItens;
    var s = r && r.serie;
    if (s && s.length > 1) {
      var p = s[0][1] > 0 ? Math.round((s[s.length - 1][1] - s[0][1]) / s[0][1] * 100) : 0;
      return '<h3 class="ic-g">RAP em ' + T.dias(s) + ' dias<b class="' + (p > 0 ? 'pos' : p < 0 ? 'neg' : 'sub') + '">' + (p > 0 ? '+' : p < 0 ? '−' : '') + Math.abs(p) + '%</b></h3>' +
        '<div class="' + (p > 0 ? 'sobe' : p < 0 ? 'desce' : '') + '">' + T.graf('item', s) + '</div>';
    }
    if (F.erro || (F.res && F.res.erro)) {
      return '<div class="ic-vazio"><span>Não deu para buscar o gráfico agora.</span><button type="button" class="btn sec" data-ic="tentar">Tentar de novo</button></div>';
    }
    if (r) return '<div class="ic-vazio">' + (r.paginaOk ? 'Este item ainda não tem histórico de RAP.' : 'O Rolimon\'s não respondeu: sem gráfico desta vez.') + '</div>';
    return '<div class="ic-vazio" role="status" aria-label="Buscando o gráfico"><i class="an-osso" style="width:auto;border-radius:8px;height:16px"></i></div>';
  }

  function fichaHtml() {
    var A = window.thAN;
    var x = juntar();
    var i = x.i;
    var meu = x.meu;
    var hold = !!(meu && meu.hold);
    var usa = !!meu && !hold && !meu.fora && A.usa(F.id);
    var esperando = !F.res && !F.erro;
    var h = '<div class="ic-t"><span class="an-q" id="ti-foto">' + A.miniatura(F.id) + (hold ? '<span class="in-re so">' + A.ic('relogio') + '</span>' : window.thItens.aviso(i)) + '</span>' +
      '<strong>' + A.esc(i.nome) + (x.n > 1 ? '<small>Você tem ' + x.n + '</small>' : '') + '</strong><button type="button" class="mais" data-ic="sai" aria-label="Fechar">' + A.ic('xis') + '</button></div>';
    h += lin('Value', i.value != null ? A.ic('x') + fmtNum(i.value) : '—', 'v') + lin('RAP', i.rap != null ? A.ic('x') + fmtNum(i.rap) : '—');
    h += lin('Best', x.best ? (i.rap > 0 && x.best !== i.rap ? (x.best > i.rap ? '<i class="pos">↑</i>' : '<i class="neg">↓</i>') : '') + A.ic('x') + fmtNum(x.best) : esperando ? '…' : '—');
    var cg = x.vendas != null ? giroCor(x.vendas, i.value != null ? i.value : i.rap, G) : null;
    h += lin('Demanda', (x.demanda ? A.esc(x.demanda) : '—') + (x.vendas != null ? ' · <i class="' + (cg === 'pos' || cg === 'neg' ? cg : '') + '">' + vendasTxt(x.vendas) + '</i>' : esperando ? ' · …/dia' : ''));
    if (hold) {
      var f = window.thItens.falta(meu);
      h += lin('Hold', f ? 'Volta em ' + f.t : 'Ainda não dá para trocar');
    }
    // Antes de ler os anúncios nesta abertura vale a última contagem guardada.
    var q = A.quemPede(F.id);
    var n = q ? q.length : A.fama(F.id) || 0;
    if (n) {
      var qv = n + (n > 1 ? ' pessoas' : ' pessoa');
      h += meu && !hold ? '<button type="button" class="ic-lin" data-ic="quem">Pedem este item<span>' + qv + A.ic('vai') + '</span></button>' : lin('Pedem este item', qv);
    }
    var era = meu && window.thItens.info.pegou[meu.uaid];
    if (era && i.vb) {
      var d = i.vb - era;
      h += lin('Desde que você pegou', d ? A.sinal(d) + fmtNum(Math.abs(d)) : 'Igual', d > 0 ? 'pos' : d < 0 ? 'neg' : 'sub');
    }
    h += graficoHtml(x.r);
    var on = meu ? A.usa(F.id) : window.thAlvos.tem(F.id);
    if (!meu || !meu.fora) {
      h += '<h3 class="ic-k">' + (meu ? 'Usar nas trades' : 'Minha meta') + '<button type="button" data-ic="' + (meu ? 'usar' : 'meta') + '" aria-pressed="' + on + '">' + (on ? 'Ligado' : 'Desligado') + '</button></h3>';
    }
    // Aberta do Avaliar: "Remover da proposta" no lugar de "Avaliar".
    var esq = F.o.remover ? ['remover', 'Remover da proposta'] : ['avaliar', 'Avaliar'];
    var dir = !meu ? (window.thCacar ? ['donos', 'Ver donos'] : null) : usa ? ['trades', 'Ver trades'] : null;
    function b(o, cls) { return '<button type="button" class="btn' + cls + '" data-ic="' + o[0] + '">' + o[1] + '</button>'; }
    h += '<div class="an-fim' + (dir ? '' : ' um') + '">' + b(esq, dir || F.o.remover ? ' sec' : '') + (dir ? b(dir, '') : '') + '</div>';
    return h + maisHtml(x);
  }

  // Quem pede o item nos anúncios, uma linha por pessoa.
  function quemHtml() {
    var A = window.thAN;
    var q = A.quemPede(F.id);
    var h = '<div class="fo-topo"><b>Quem quer ' + A.esc(juntar().i.nome) + '</b><button type="button" class="mais" data-ic="sai" aria-label="Fechar">' + A.ic('xis') + '</button></div>';
    if (!(q && q.length) && A.buscandoAnuncios()) return h + '<div class="an-busca" role="status"><span>Buscando quem quer…</span></div>';
    if (!q || !q.length) return h + '<div class="meio" style="padding:24px 0"><span class="ic">' + A.ic('face') + '</span><b>Ninguém agora</b><small>Os anúncios mudam toda hora.</small></div>';
    return h + q.slice(0, 40).map(function (p) {
      return '<div class="li"><span class="foto">' + A.ic('face') + '</span><span class="q"><b>' + A.esc(p.nome) + '</b><small>' + (p.ja ? '✓ Aberta' : A.haQuanto(p.em)) + '</small></span>' +
        (p.u ? '<button type="button" class="btn' + (p.ja ? ' sec' : '') + '" data-ic="abrir" data-k="' + A.esc(p.chave) + '" data-u="' + A.esc(p.u) + '" aria-label="Abrir trade com ' + A.esc(p.nome) + '">' + A.ic('abre') + 'Abrir trade</button>' : '') + '</div>';
    }).join('');
  }
  function desenhar() {
    if (!F) return;
    var el = $('ti-folha');
    var h = F.quem ? quemHtml() : fichaHtml();
    if (el.thH === h) return;
    el.thH = h;
    el.innerHTML = h;
    // A primeira vez com o gráfico: ele se desenha.
    if (!F.quem && F.res && !F.riscou) {
      F.riscou = true;
      window.thItens.riscar(el);
    }
  }

  function fechar() {
    if (!F) return;
    clearTimeout(timer);
    F = null;
    $('ti-fundo').classList.add('oculto');
    $('ti-folha').classList.add('oculto');
    $('ti-folha').thH = null;
  }
  // Pede ao Scriptable pela ponte (o endereço é barrado lá; só a página do item sai).
  function pedir() {
    var id = F.id;
    clearTimeout(timer);
    F.erro = false;
    F.res = null;
    var f = document.createElement('iframe');
    f.style.display = 'none';
    f.src = PONTE + 'cartao?id=' + encodeURIComponent(id) + '&t=' + Date.now();
    document.body.appendChild(f);
    setTimeout(function () { if (f.parentNode) f.parentNode.removeChild(f); }, 5000);
    timer = setTimeout(function () {
      if (!F || F.id !== id) return;
      F.erro = true;
      desenhar();
    }, 20000);
  }
  // A foto tocada voa até o lugar dela na ficha.
  function voar(de, para) {
    var A = window.thAN;
    if (!de || !para || A.calmo() || !de.animate) return;
    var a = de.getBoundingClientRect();
    var b = para.getBoundingClientRect();
    if (!a.width || !b.width) return;
    var c = de.cloneNode(true);
    c.classList.add('ic-voa');
    c.style.cssText = 'left:' + b.left + 'px;top:' + b.top + 'px;width:' + b.width + 'px;height:' + b.height + 'px';
    document.body.appendChild(c);
    para.style.visibility = 'hidden';
    A.anima(c, [{ transform: 'translate(' + (a.left - b.left) + 'px,' + (a.top - b.top) + 'px) scale(' + a.width / b.width + ')' }, { transform: 'none' }], 0, 380);
    setTimeout(function () {
      para.style.visibility = '';
      if (c.parentNode) c.parentNode.removeChild(c);
    }, 380);
  }
  function abrir(o) {
    if (!o || !o.id || !window.thAN || !window.thItens) return;
    F = { id: String(o.id), o: o, res: null };
    pedir();
    window.thAN.pedirMiniaturas([F.id]);
    var el = $('ti-folha');
    el.thH = null;
    $('ti-fundo').classList.remove('oculto');
    el.classList.remove('oculto');
    desenhar();
    el.scrollTop = 0;
    voar(o.de, document.querySelector('#ti-foto .thumb'));
    window.thAN.anima(el, [{ opacity: 0, transform: 'translateY(-50%) scale(.9)' }, { opacity: 1, transform: 'translateY(-50%)' }]);
    window.thAN.umAum(el.querySelectorAll('.ic-lin'));
  }

  // Sai da ficha para outra aba, sem deixar janela aberta por cima.
  function sairPara(fazer) {
    fechar();
    window.thAN.fecharJan();
    fazer();
  }
  var mudoAte = 0;
  $('ti-folha').addEventListener('click', function (ev) {
    var b = ev.target.closest('[data-ic]');
    // Toque duplo: a janela acabou de mudar e o 2º toque cairia em outro botão.
    if (!b || !F || Date.now() < mudoAte) return;
    var A = window.thAN;
    var a = b.getAttribute('data-ic');
    var id = F.id;
    if (a === 'sai') fechar();
    else if (a === 'tentar') pedir();
    else if (a === 'usar') A.alternarUso(id);
    else if (a === 'meta') {
      if (!window.thAlvos.tem(id) && window.thAlvos.qtd() >= 8) { A.toast('Já são 8 metas. Tire uma antes.'); return; }
      window.thAlvos.alternar(id);
    } else if (a === 'quem') {
      F.quem = true;
      A.lerAnuncios();
      $('ti-folha').scrollTop = 0;
      desenhar();
      A.umAum($('ti-folha').querySelectorAll('.li'));
    } else if (a === 'abrir') {
      mudoAte = Date.now() + 700;
      A.abrirTrade(b.getAttribute('data-k'), b.getAttribute('data-u'));
    } else if (a === 'donos') window.thCacar(id);
    else if (a === 'remover') {
      var r = F.o.remover;
      fechar();
      r();
    } else {
      var meu = juntar().meu;
      if (a === 'trades') sairPara(function () { A.verTrades(meu.uaid); });
      else if (a === 'avaliar') {
        sairPara(function () {
          window.thAvaliarTrade({ dou: meu ? [{ u: meu.uaid }] : [], recebo: meu ? [] : [{ id: id }], robuxDou: 0, robuxRecebo: 0 });
          window.thAba('avaliar');
        });
      }
    }
    desenhar();
  });
  // "toggle" não sobe na árvore: escuta na descida.
  $('ti-folha').addEventListener('toggle', function (ev) { if (F && ev.target.className === 'ic-mais') F.mais = ev.target.open; }, true);
  $('ti-fundo').addEventListener('click', fechar);

  window.receberCartao = function (res) {
    var d = $('diag-cartao');
    if (d && res) d.textContent = 'Tela do item ' + res.id + ': ' + (res.erro || (res.diag || []).join(' · '));
    if (!res || !F || String(res.id) !== F.id) return;
    clearTimeout(timer);
    F.erro = false;
    F.res = res;
    desenhar();
  };
  window.thItem = { abrir: abrir, fechar: fechar, mudou: desenhar };
}

// v7.9: giroJson = parametrosGiro (a régua de giro pinta as vendas/dia).
function script(ponteJson, giroJson) {
  return '<script>\n' + giroCor.toString() + '\n(' + paginaItem.toString() + ')(' + ponteJson + ', ' + (giroJson || 'null') + ');\n</script>';
}

module.exports = {
  carregar, lerPagina, tela, css, script, extrairVar, serieDoHistorico, porDia, demandaPorVendas,
  lerGuardados, gravarGuardados, entrada, guardarPagina, marcarFalhaPagina, CARTAO_FALHA_H, guardarBest, paginaGuardada, linha, linhas, MIRA, RBX,
  opFaixas, reguaOp,
  giroCor, parametrosGiro, notaItem, parametrosNota, ICONES, ic,
};
