// Tela do item (v6.10; o card nasceu na v6.9), no estilo dos bots de trade do Discord.
// Ao tocar num item (Inventário, das duas contas, e Avaliar), abre uma tela cheia
// só dele. A página pede os dados pela ponte (PONTE + 'cartao?id=<assetId>'); o
// Scriptable busca a página do item no Rolimon's (no toque, ou usa a que a fila
// da linha buscou há até CARTAO_CACHE_MIN), faz as contas aqui e devolve tudo
// pronto. A página só desenha.
// v6.11: a fila do painel.js busca as páginas por trás para a linha do
// Inventário (vendas/dia e Best Price) e guarda no iPhone (lerGuardados...).
//
// Ordem da tela (aprovada pelo Rafael):
// 1. Gráfico do RAP dos últimos CARTAO_DIAS dias (1 ponto por dia).
// 2. OP para dar | OP para pedir: réguas do veredito × demanda do item.
// 3. Best Price | Depois da venda: RAP + (Best − RAP) / 10 (regra do Roblox).
// 4. Vendas por dia | Demanda (do Rolimon's ou, sem ela, estimada pelas vendas).
// 5. Alertas e mudanças em 24h (do Inventário). 6. Links e, no Avaliar, Remover.
// v6.10: o RSI-21 saiu (não ajudava na decisão).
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
    demVermelha: c.ANUNCIO_GIRO_DEMANDA_VERMELHA != null ? c.ANUNCIO_GIRO_DEMANDA_VERMELHA : 1,
    riscoPct: c.ANUNCIO_RISCO_VALUE_PCT != null ? c.ANUNCIO_RISCO_VALUE_PCT : 15,
  };
}

// Classe de cor do texto das vendas: verde, vermelho ou nenhuma (cinza = a cor
// normal do texto pequeno). Mesma conta da giroCor.
function classeGiro(v, base, G) {
  var c = giroCor(v, base, G);
  return c === 'pos' || c === 'neg' ? c : '';
}

// ---------- v9: nota do item (config NOTA_ITEM) ----------
// Uma função só para Anúncios, Ideias e notificações. i = item do catálogo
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

// A tela do item (uma só, usada pelo Inventário e pelo Avaliar). Fica no fim do <body>.
function tela() {
  return (
    '<div id="tela-item" class="ti oculto" role="dialog" aria-modal="true" aria-labelledby="ti-nome">' +
    // v6.10.1: o Voltar fica numa barra fixa embaixo (no topo ele ficava colado
    // no "Close" do Scriptable). v7.0 (protótipo C · Gráfico primeiro): foto
    // pequena + nome no título do tema; o gráfico logo em cima; os números numa
    // lista grande, um por linha.
    '<div class="ti-corpo">' +
    // v7.9 (auditoria IT-1 e IT-3): o botão de alvo ficou compacto, embaixo do
    // nome (antes era largo, entre o nome e o gráfico); logo depois vem a faixa
    // com os números da decisão, na ordem do Rafael: vendas/dia, RAP, Value, Best.
    // v8.30 (protótipo "Mosaico"): foto grande num bloco + bloco do nome e do alvo.
    '<div class="ti-topo"><div class="ti-foto"><img class="thumb oculto" id="ti-thumb" alt=""></div><span class="t"><b id="ti-nome"></b>' +
    // v7.8 (protótipo M3): marcar/tirar o item dos alvos (só aparece quando a aba
    // Anúncios está montada: window.thAlvos).
    '<button type="button" class="ti-alvo oculto" id="ti-alvo" aria-pressed="false">' + MIRA + '<span id="ti-alvo-t">Marcar alvo</span></button>' +
    '</span></div>' +
    // v8.14.x (protótipo C2): o conselho (Travado, Segurar, Passar adiante...)
    // embaixo do nome, sem caixa: ícone + palavra na cor e o motivo embaixo.
    '<div id="ti-cs" class="ti-cs oculto"></div>' +
    '<div class="ti-n4" id="ti-nums"></div>' +
    // v8.4: abre a fila de donos Premium deste item (window.thCacar, spam.js).
    // v8.26 (IT-2): logo depois dos números.
    '<button type="button" class="btn ti-acao oculto" id="ti-cacar">Caçar donos</button>' +
    '<div id="ti-card"></div>' +
    '<div id="ti-alertas" class="ti-bloco oculto"></div>' +
    '<div id="ti-mud" class="ti-bloco oculto"></div>' +
    '<div class="ti-links"><a class="btn sec ti-acao" id="ti-rol" href="#">Ver no Rolimon\'s</a><a class="btn sec ti-acao" id="ti-rbx" href="#">Ver no Roblox</a></div>' +
    '<button type="button" class="btn sec ti-acao ti-perigo oculto" id="ti-remover">Remover da proposta</button>' +
    '</div>' +
    '<div class="ti-pe"><button type="button" class="ti-voltar" id="ti-voltar">‹ Voltar</button></div>' +
    '</div>'
  );
}

function css() {
  return `
.ti{position:fixed;top:0;left:0;right:0;bottom:0;z-index:45;overflow-y:auto;-webkit-overflow-scrolling:touch;overscroll-behavior:contain;background:var(--bg);color:var(--fg)}
html.ti-aberta,html.ti-aberta body{overflow:hidden}
.ti-barra{display:flex;align-items:center;gap:12px;max-width:640px;margin:0 auto;padding:max(16px,env(safe-area-inset-top)) 16px 0}
.ti-titulo{flex:1;min-width:0;display:flex;align-items:center;gap:10px}
.ti-pe{position:fixed;left:0;right:0;bottom:0;z-index:3;padding:10px 16px max(12px,env(safe-area-inset-bottom));background:var(--bg);border-top:1px solid var(--borda)}
.ti-voltar{display:block;width:100%;max-width:640px;height:46px;margin:0 auto;padding:0 18px;border:0;border-radius:23px;background:none;box-shadow:inset 0 0 0 1.5px var(--fio);font-size:16px;font-weight:700;-webkit-tap-highlight-color:transparent}
.ti-voltar:active{opacity:.7}
.ti-titulo .thumb{flex:none;width:34px;height:34px;border-radius:var(--r-peca)}
.ti-titulo b{min-width:0;font-size:16px;font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.ti-corpo{display:flex;flex-direction:column;gap:12px;max-width:640px;margin:0 auto;padding:max(16px,env(safe-area-inset-top)) 16px calc(96px + env(safe-area-inset-bottom))}
/* v8.30 (protótipo "Mosaico", mosaico-avaliar.html): a ficha em blocos, como a
   aba Plano. Topo = bloco da foto (132px) + bloco do nome e do alvo. */
.ti-topo{display:grid;grid-template-columns:132px minmax(0,1fr);gap:8px}
.ti-foto{display:grid;place-items:center;height:132px;border-radius:18px;background:var(--card2)}
.ti-topo .thumb{width:108px;height:108px;object-fit:contain}
.ti-topo .t{display:flex;flex-direction:column;justify-content:space-between;align-items:flex-start;gap:8px;min-width:0;padding:12px;border-radius:18px;background:var(--card);border:1px solid var(--borda)}
.ti-topo b{font-family:var(--f-grifo,inherit);font-stretch:112%;font-weight:800;font-size:20px;line-height:1.1;overflow-wrap:anywhere}
/* Conselho (protótipo C2) num bloco: ícone redondo cheio + palavra na cor e o
   motivo embaixo. Travado lilás, Passar adiante laranja, Segurar verde; Descer
   e Juntar na cor do texto. */
.ti-cs{display:flex;align-items:center;gap:10px;padding:12px 14px;border-radius:18px;background:var(--card);border:1px solid var(--borda);--cs:var(--fg)}
.ti-cs.trav{--cs:var(--hold)}.ti-cs.pass{--cs:var(--warn)}.ti-cs.sg{--cs:var(--pos)}
.ti-cs-ic{display:grid;place-items:center;flex:none;width:36px;height:36px;border-radius:50%;background:var(--cs);color:var(--on-status)}
.ti-cs.trav .ti-cs-ic{color:var(--on-hold,var(--on-status))}
.ti-cs-ic svg{width:60%;height:60%}
.ti-cs-tx{min-width:0}
.ti-cs-l{display:block;font-size:18px;font-weight:900;line-height:1.2;color:var(--cs)}
.ti-cs-m{display:block;font-size:13px;font-weight:600;line-height:1.35;color:var(--fg);opacity:.85}
/* v7.9 (IT-1): números da decisão; v8.30: blocos 2×2 com número grande. */
.ti-n4{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:8px}
.ti-n4>span{display:flex;flex-direction:column;gap:3px;min-width:0;padding:10px 14px 12px;border-radius:16px;background:var(--card);border:1px solid var(--borda)}
.ti-n4>span:nth-child(2){background:var(--card2)}
.ti-n4 small{font-size:12px;font-weight:700;color:var(--sub);white-space:nowrap}
.ti-n4 b{font-family:var(--f-grifo,inherit);font-stretch:112%;font-size:26px;letter-spacing:-.01em;font-weight:800;line-height:1.05;font-variant-numeric:tabular-nums;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ti-n4 b.ti-gr{font-size:20px;line-height:1.35}
.ti-n4 b i{font-style:normal;font-size:.6em;margin-left:3px}
.ti-n4 .rap{color:var(--rap)}.ti-n4 .pos{color:var(--pos)}.ti-n4 .neg{color:var(--neg)}.ti-n4 .best{color:var(--best)}
.ti-n4 .sem{color:var(--sub);font-weight:600}
/* RAP se vender no Best, Demanda e as OPs: blocos 2×2; OP para pedir em verde
   cheio (ganho) e OP para dar em rosa cheio (pago). */
.ti-op{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:8px}
.ti-op>div{display:flex;flex-direction:column;gap:2px;min-width:0;padding:10px 12px 12px;border-radius:16px;background:var(--card);border:1px solid var(--borda)}
.ti-op small{font-size:12px;font-weight:700;color:var(--sub)}
.ti-op b{font-family:var(--f-grifo,inherit);font-stretch:112%;font-size:22px;font-weight:800;line-height:1.1;letter-spacing:-.01em;font-variant-numeric:tabular-nums;overflow-wrap:anywhere}
.ti-op em{font-style:normal;font-size:11.5px;font-weight:700;line-height:1.3;color:var(--sub)}
.ti-op .pos{color:var(--pos)}.ti-op .warn{color:var(--warn)}.ti-op .neg{color:var(--neg)}.ti-op .rap{color:var(--rap)}
.ti-op .sem{font-size:15px;font-weight:600;color:var(--sub)}
.ti-op>div.ganho{background:var(--pos);border-color:var(--pos)}
.ti-op>div.pago{background:var(--neg);border-color:var(--neg)}
.ti-op>div:is(.ganho,.pago) :is(small,em,b,span){color:var(--on-status)}
.ti-op>div:is(.ganho,.pago) :is(small,em){opacity:.72}
#ti-card{display:flex;flex-direction:column;gap:12px}
/* Peças da ficha sem o degrau (como o Plano) e com cantos de 18px. */
#tela-item :is(.ti-graf,.ti-bloco,.ti-erro){border:1px solid var(--borda)!important;border-radius:18px}
#tela-item .ti-leg{gap:6px;padding-top:0;border-top:0}
#tela-item .ti-leg span{padding:7px 9px;border-radius:11px;background:var(--card2)}
#tela-item .ti-leg b{font-family:var(--f-grifo,inherit);font-stretch:112%;font-size:15px;font-weight:800}
.ti-graf{display:flex;flex-direction:column;gap:6px;padding:12px 12px 8px;border-radius:var(--r-card);background:var(--card);border:1px solid var(--card-borda)}
.ti-graf small{font-size:12.5px;font-weight:700;color:var(--sub)}
.ti-graf svg{display:block;width:100%;height:auto;overflow:visible}
.ti-grade{display:grid;grid-template-columns:1fr 1fr;gap:12px}
.ct-c{display:flex;flex-direction:column;gap:2px;min-width:0;padding:10px 12px;border-radius:var(--r-card);background:var(--card);border:1px solid var(--card-borda)}
.ct-c small{font-size:12.5px;font-weight:700;color:var(--sub)}
.ct-c b{font-size:19px;font-weight:700;font-variant-numeric:tabular-nums}
.ct-c span{font-size:13px;font-weight:600;font-variant-numeric:tabular-nums}
.ct-c em{font-style:normal;font-size:11px;line-height:1.3;color:var(--sub)}
.ct-c i{font-style:normal}
:is(.ct-c,.ct-nota,.ti-leg) .pos{color:var(--pos)}
:is(.ct-c,.ct-nota,.ti-leg) .warn{color:var(--warn)}
:is(.ct-c,.ct-nota,.ti-leg) .neg{color:var(--neg)}
.ct-c .rap{color:var(--rap)}
.ct-c .sem{font-size:15px;font-weight:600;color:var(--sub)}
.ct-nota{font-size:12px;line-height:1.4;color:var(--sub)}
.ct-nota b{font-weight:700}
.ti-leg{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;padding-top:8px;border-top:1px solid var(--borda)}
.ti-leg span{display:flex;flex-direction:column;gap:1px;min-width:0}
.ti-leg small{font-size:12.5px;font-weight:700;color:var(--sub);white-space:nowrap}
.ti-leg b{font-size:14px;font-weight:700;font-variant-numeric:tabular-nums;white-space:nowrap}
.ct-esq{height:190px;border-radius:var(--r-card);background:var(--card);opacity:.6}
@media (prefers-reduced-motion:no-preference){.ct-esq{animation:ctPulsa 1.2s ease-in-out infinite alternate}@keyframes ctPulsa{from{opacity:.45}to{opacity:.7}}}
.ti-bloco{display:flex;flex-direction:column;gap:8px;padding:12px 14px;border-radius:var(--r-card);background:var(--card);border:1px solid var(--card-borda)}
.ti-bloco h3{margin:0;font-size:12.5px;font-weight:700;color:var(--sub)}
.ti-links{display:grid;grid-template-columns:1fr 1fr;gap:12px}
/* v8.8.0: o visual dos botões vem da classe .btn (um estilo só em todos os temas);
   aqui só o encaixe. */
.ti-acao{display:flex;width:100%;line-height:1.2;text-align:center;text-decoration:none;-webkit-tap-highlight-color:transparent}
.ti-acao.btn.sec.ti-perigo{color:var(--neg)}
/* v7.8: botão de alvo (cheio quando o item é alvo). v7.9 (IT-3): compacto,
   embaixo do nome, mira + palavra curta. */
.ti-alvo{display:inline-flex;align-items:center;gap:7px;min-height:44px;padding:6px 14px 6px 10px;border-radius:999px;border:1px solid var(--borda);background:var(--card);font:inherit;font-size:13.5px;font-weight:700;color:var(--acc-t);-webkit-tap-highlight-color:transparent}
.ti-alvo .mira{flex:none;width:17px;height:17px}
.ti-alvo.on{background:var(--acc-fundo);border-color:var(--acc);color:var(--on-acc)}
.ti-erro{display:flex;flex-direction:column;align-items:flex-start;gap:10px;padding:12px 14px;border-radius:var(--r-card);background:var(--card);border:1px solid var(--card-borda);font-size:14px;color:var(--sub)}
.ti-erro b{color:var(--fg);font-size:15px}
.ti-alvo:active{opacity:.75}
#diag-cartao{white-space:pre-wrap;overflow-wrap:anywhere}
`;
}

// Roda na página (injetada por toString: não pode usar nada de fora dela).
// window.thItem.abrir({ id, nome, thumb, alertas, mudancas, tituloMud, remover })
// alertas/mudancas = [[texto, classe]]; remover = função (só no Avaliar).
function paginaItem(PONTE, G) {
  var atual = null;
  var timer = null;
  function $(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function num(n) { return Math.round(n).toLocaleString('pt-BR'); }
  function pct(p) { return (Math.round(p * 10) / 10).toLocaleString('pt-BR'); }
  function faixa(l, f) { return l[0] === l[1] ? f(l[0]) : f(l[0]) + '–' + f(l[1]); }
  function caixa(rot, valor, linha2, nota) {
    return '<div class="ct-c"><small>' + rot + '</small>' + valor +
      (linha2 ? '<span>' + linha2 + '</span>' : '') + (nota ? '<em>' + nota + '</em>' : '') + '</div>';
  }
  var SEM = '<b class="sem">—</b>';

  function dataCurta(t) {
    var d = new Date(t);
    return ('0' + d.getDate()).slice(-2) + '/' + ('0' + (d.getMonth() + 1)).slice(-2);
  }

  // Gráfico do RAP: área + linha, linhas tracejadas no maior e no menor RAP, o
  // ponto de hoje no fim e as datas do começo, do meio e do fim embaixo.
  // v6.10.1: os números saíram de dentro do gráfico (se atravessavam) e foram
  // para a legenda colorida logo abaixo (legenda()).
  function grafico(serie) {
    var W = 320, H = 132, E = 2, BAIXO = H + 20;
    var t0 = serie[0][0], t1 = serie[serie.length - 1][0];
    var min = Infinity, max = -Infinity;
    serie.forEach(function (p) { if (p[1] < min) min = p[1]; if (p[1] > max) max = p[1]; });
    var lo = min, hi = max;
    if (hi === lo) { hi += 1; lo -= 1; }
    function x(t) { return t1 === t0 ? W - E : E + ((t - t0) / (t1 - t0)) * (W - 2 * E); }
    function y(v) { return 8 + (1 - (v - lo) / (hi - lo)) * (H - 16); }
    var linha = '';
    serie.forEach(function (p, k) { linha += (k ? 'L' : 'M') + x(p[0]).toFixed(1) + ' ' + y(p[1]).toFixed(1); });
    var area = linha + 'L' + x(t1).toFixed(1) + ' ' + H + 'L' + x(t0).toFixed(1) + ' ' + H + 'Z';
    var ult = serie[serie.length - 1];
    var tm = t0 + (t1 - t0) / 2;
    // Cores por style (var() em atributo de SVG não é garantido no WebKit).
    var txt = 'font-size="12" style="fill:var(--sub)"';
    return '<svg viewBox="0 0 ' + W + ' ' + BAIXO + '" role="img" aria-label="Gráfico do RAP">' +
      // v7.9 (IT-2): maior e menor em cinza; o menor RAP não é "ruim".
      '<line x1="0" x2="' + W + '" y1="' + y(max).toFixed(1) + '" y2="' + y(max).toFixed(1) + '" style="stroke:var(--sub);opacity:.6" stroke-dasharray="3 3"/>' +
      '<line x1="0" x2="' + W + '" y1="' + y(min).toFixed(1) + '" y2="' + y(min).toFixed(1) + '" style="stroke:var(--sub);opacity:.6" stroke-dasharray="3 3"/>' +
      '<path d="' + area + '" style="fill:var(--rap);opacity:.12"/>' +
      '<path d="' + linha + '" style="fill:none;stroke:var(--rap)" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>' +
      '<circle cx="' + x(ult[0]).toFixed(1) + '" cy="' + y(ult[1]).toFixed(1) + '" r="4" style="fill:var(--rap);stroke:var(--card)" stroke-width="2"/>' +
      '<text x="' + E + '" y="' + (BAIXO - 1) + '" ' + txt + '>' + dataCurta(t0) + '</text>' +
      '<text x="' + (W / 2) + '" y="' + (BAIXO - 1) + '" text-anchor="middle" ' + txt + '>' + dataCurta(tm) + '</text>' +
      '<text x="' + (W - E) + '" y="' + (BAIXO - 1) + '" text-anchor="end" ' + txt + '>' + dataCurta(t1) + '</text>' +
      '</svg>';
  }

  // Legenda do gráfico: maior (verde), menor (vermelho), hoje e a variação no período.
  function legenda(serie, dias) {
    var min = Infinity, max = -Infinity;
    serie.forEach(function (p) { if (p[1] < min) min = p[1]; if (p[1] > max) max = p[1]; });
    var hoje = serie[serie.length - 1][1];
    var ini = serie[0][1];
    var v = ini > 0 ? ((hoje - ini) / ini) * 100 : 0;
    var cv = v > 0.05 ? 'pos' : v < -0.05 ? 'neg' : '';
    var sv = v > 0.05 ? '▲ ' : v < -0.05 ? '▼ ' : '';
    return '<div class="ti-leg">' +
      '<span><small>Maior</small><b>' + num(max) + '</b></span>' +
      '<span><small>Menor</small><b>' + num(min) + '</b></span>' +
      '<span><small>Em ' + dias + ' dias</small><b class="' + cv + '">' + (sv ? sv + pct(Math.abs(v)) + '%' : '—') + '</b></span>' +
      '</div>';
  }

  // 0 terrível .. 4 incrível. v7.9: Baixa e Terrível ficam vermelhas (a mesma
  // leitura da régua de giro, em que demanda Baixa/Terrível já conta como vermelho).
  function corDemanda(d) { return d >= 0 && d <= 1 ? 'neg' : d >= 3 ? 'pos' : ''; }
  // "2,6/dia" (mesmo formato do resto do app).
  function vendasTxt(v) {
    var casas = v >= 10 ? 0 : v >= 1 ? 1 : 2;
    return String(Number(v.toFixed(casas))).replace('.', ',') + '/dia';
  }

  // v7.9 (IT-1): faixa de números logo abaixo do nome, na ordem do Rafael:
  // vendas/dia (cor da régua de giro), RAP (lilás), Value ("—" sem value) e
  // Best (roxo e com ▲ quando está acima do RAP, como no Perfil).
  function faixaNums(res) {
    function cel(rot, valor) { return '<span><small>' + rot + '</small>' + valor + '</span>'; }
    if (!res) {
      var e = '<b class="sem">…</b>';
      return cel('Vendas', e) + cel('RAP', e) + cel('Value', e) + cel('Best', e);
    }
    var semDado = '<b class="sem">—</b>';
    // Milhões: número menor para caber inteiro no bloco.
    function gr(n) { return num(n).length > 7 ? ' ti-gr' : ''; }
    var base = res.value != null ? res.value : res.rap;
    var cg = res.vendasDia != null && typeof giroCor === 'function' ? giroCor(res.vendasDia, base, G) : null;
    var acima = res.best && res.rap != null && res.best > res.rap;
    return cel('Vendas', res.vendasDia != null ? '<b class="' + (cg === 'pos' || cg === 'neg' ? cg : '') + '">' + vendasTxt(res.vendasDia) + '</b>' : semDado) +
      cel('RAP', res.rap != null ? '<b class="rap' + gr(res.rap) + '">' + num(res.rap) + '</b>' : semDado) +
      cel('Value', res.value != null ? '<b class="' + gr(res.value) + '">' + num(res.value) + '</b>' : semDado) +
      cel('Best', res.best ? '<b class="' + (acima ? 'best' : '') + gr(res.best) + '">' + num(res.best) + (acima ? '<i>▲</i>' : '') + '</b>' : semDado);
  }

  // v7.9 (ES-3): erro em português simples, com "Tentar de novo"; o detalhe
  // técnico fica no Diagnóstico (linha "Tela do item").
  function erroHtml(txt) {
    return '<div class="ti-erro"><b>' + txt + '</b><span>Pode ser a internet ou o Rolimon\'s fora do ar.</span>' +
      '<button type="button" class="btn sec" id="ti-tentar">Tentar de novo</button></div>';
  }

  function desenhar(res) {
    if (res.erro) return erroHtml('Não deu para buscar os dados deste item agora.');
    var h = '';
    if (res.serie && res.serie.length >= 2) {
      h += '<div class="ti-graf"><small>RAP em ' + res.dias + ' dias</small>' + grafico(res.serie) + legenda(res.serie, res.dias) + '</div>';
    } else {
      h += '<div class="ct-nota">' + (res.paginaOk ? 'Este item ainda não tem histórico de RAP para o gráfico.' :
        'O Rolimon\'s não respondeu: sem gráfico desta vez.') + '</div>';
    }
    var op = res.op;
    // v7.0: lista grande, um número por linha (com a linha pequena embaixo).
    // v7.9: Best e vendas/dia foram para a faixa de cima (cada informação num
    // lugar só). Cores: verde = o que você ganha ou o que sobe; vermelho = o que
    // desce ou trava; o resto na cor normal (o laranja ficou só para risco e hold).
    // v8.30 (Mosaico): cada número é um bloco (rótulo, número, linha pequena).
    // Ordem: RAP se vender no Best, Demanda, OP para pedir (verde), OP para dar (rosa).
    function li(rot, valor, sub, cls) {
      return '<div' + (cls ? ' class="' + cls + '"' : '') + '><small>' + rot + '</small><b>' + valor + '</b>' + (sub ? '<em>' + sub + '</em>' : '') + '</div>';
    }
    var S = '<span class="sem">—</span>';
    h += '<div class="ti-op">';
    if (res.depois != null && res.rap != null) {
      var dif = res.depois - res.rap;
      // v8.13.0 (IT-2): só vale cor e seta se a diferença for relevante (1% ou mais do
      // RAP, ou 10 Robux ou mais); senão fica cinza, "≈ igual ao RAP".
      var relevante = Math.abs(dif) >= 10 || (res.rap > 0 && Math.abs(dif) / res.rap >= 0.01);
      if (relevante) {
        var cd = dif > 0 ? 'pos' : 'neg';
        h += li('RAP se vender no Best', '<span class="' + cd + '">' + num(res.depois) + '</span>',
          (dif > 0 ? '▲ +' + num(dif) : '▼ −' + num(-dif)) + ' no RAP');
      } else {
        h += li('RAP se vender no Best', '<span style="color:var(--sub)">' + num(res.depois) + '</span>', '≈ igual ao RAP');
      }
    } else {
      h += li('RAP se vender no Best', S);
    }
    h += li('Demanda', res.demanda ? '<span class="' + corDemanda(res.demandaN) + '">' + esc(res.demanda) + '</span>' : S,
      res.demanda && res.demandaEstimada ? 'estimada pelas vendas' : '');
    if (op) {
      h += li('OP para pedir', faixa(op.pedir.pct, pct) + '%', '+' + faixa(op.pedir.robux, num) + ' de value', 'ganho');
      h += li('OP para dar', faixa(op.dar.pct, pct) + '%', '+' + faixa(op.dar.robux, num) + ' de value', 'pago');
    } else {
      h += li('OP para pedir', S) + li('OP para dar', S);
    }
    h += '</div>';
    if (op) {
      var aj = Math.round((op.mult - 1) * 100);
      // Só quando muda algo: o value e o RAP já estão nos blocos de cima.
      if (aj || res.semValue) {
        h += '<div class="ct-nota">OP' + (aj ? ' <b class="' + (aj > 0 ? 'pos' : 'neg') + '">' + (aj > 0 ? '+' : '−') + Math.abs(aj) + '%</b> pela demanda' : '') +
          (res.semValue ? (aj ? ',' : '') + ' sobre o RAP (item sem value)' : '') + '.</div>';
      }
    }
    return h;
  }

  function bloco(id, titulo, linhas, simbolo) {
    var el = $(id);
    if (!linhas || !linhas.length) { el.classList.add('oculto'); el.innerHTML = ''; return; }
    el.innerHTML = '<h3>' + esc(titulo) + '</h3>' + linhas.map(function (x) {
      return '<div class="motivo"><span class="marca ' + esc(x[1]) + '">' + simbolo(x[1]) + '</span><span class="' + esc(x[1]) + '">' + esc(x[0]) + '</span></div>';
    }).join('');
    el.classList.remove('oculto');
  }

  // Protótipo C2: o conselho chega como o 1º alerta, "Rótulo: motivo. Risco: ..."
  // (data-cs, anuncios-pagina.js). Ele sai dos Alertas e vai para embaixo do
  // nome; os Alertas não repetem o que o conselho já diz.
  var CS = { 'Travado': 'trav', 'Segurar': 'sg', 'Passar adiante': 'pass', 'Descer': 'desc', 'Juntar': 'junt' };
  var CS_IC = {
    trav: 'M5 11h14v10H5zM8 11V7.5a4 4 0 0 1 8 0V11',
    pass: 'M4 12h12M12 6l6 6-6 6M20 4v16',
    sg: 'M3 17l6-6 4 4 8-8M15 7h6v6',
    desc: 'M12 4v14M6 12l6 6 6-6',
    junt: 'M6 4v5a6 6 0 0 0 12 0V4M12 15v5',
    evita: 'M12 4.5v9.5M12 18.8v.4',
    ok: 'M5 12.5l4.5 4.5L19 7.5'
  };
  // Bloco da decisão: k = classe da cor, icone = CS_IC.
  function pintarConselho(k, icone, rot, mot) {
    var el = $('ti-cs');
    el.className = 'ti-cs ' + k;
    // v8.30 (Mosaico): ícone redondo cheio + palavra e motivo ao lado.
    el.innerHTML = '<span class="ti-cs-ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + CS_IC[icone] + '"/></svg></span>' +
      '<span class="ti-cs-tx"><b class="ti-cs-l">' + esc(rot) + '</b><span class="ti-cs-m">' + esc(mot) + '</span></span>';
  }
  // Item SEU aberto fora do Perfil (Avaliar, Plano, Anúncios): o mesmo conselho do
  // cartão do Perfil (data-cs). Com várias cópias, a que não está travada.
  // '' = é seu, sem conselho ainda; null = não é seu.
  function conselhoDoPerfil(id) {
    if (!/^\d+$/.test(id)) return null;
    var its = document.querySelectorAll('#inv-1 .item[data-asset="' + id + '"]');
    if (!its.length) return null;
    var txt = '';
    for (var k = 0; k < its.length; k++) {
      var c = its[k].getAttribute('data-cs') || '';
      if (c && (!txt || txt.indexOf('Travado') === 0)) txt = c;
    }
    return txt;
  }
  // Item que você NÃO tem: pegar ou evitar, pela régua dele (giro, demanda, value
  // contra RAP e Best). Sem vendas = sem palpite.
  function decidirPegar(res) {
    var cat = typeof TH_D !== 'undefined' && TH_D && TH_D.catalogo ? TH_D.catalogo[res.id] : null;
    if (cat && (cat[6] & 1)) return ['pass', 'evita', 'Evitar', 'Projected: o RAP está inflado.'];
    if (res.value != null && G && res.value >= (1 + G.riscoPct / 100) * Math.max(res.rap || 0, res.best || 0)) {
      return ['pass', 'evita', 'Evitar', 'Value bem acima do RAP e do Best: pode cair.'];
    }
    var cor = res.vendasDia != null ? giroCor(res.vendasDia, res.value != null ? res.value : res.rap, G) : null;
    if (!cor) return null;
    if (cor === 'neg' || res.demandaN === 0) return ['pass', 'evita', 'Evitar', 'Vende pouco: pode ficar parado com você.'];
    if (cor === 'pos' && res.demandaN >= 2) return ['sg', 'ok', 'Bom de pegar', 'Gira bem e tem demanda.'];
    return ['desc', 'ok', 'Dá para pegar', 'Giro ou demanda no meio: só com a conta boa.'];
  }
  function separarConselho(lista) {
    var cs = null, resto = [];
    (lista || []).forEach(function (x) {
      if (!cs && x && x[1] === 'sub') {
        var txt = String(x[0] || '');
        for (var rot in CS) {
          if (txt.indexOf(rot + ': ') === 0) {
            var corpo = txt.slice(rot.length + 2);
            var r = corpo.indexOf(' Risco: ');
            cs = { k: CS[rot], rot: rot, t: r >= 0 ? corpo.slice(0, r) : corpo, rk: r >= 0 ? corpo.slice(r + 8) : '' };
            return;
          }
        }
      }
      resto.push(x);
    });
    return { cs: cs, resto: resto };
  }
  function mostrarConselho(id, alertas) {
    var sep = separarConselho(alertas);
    var el = $('ti-cs');
    var c = sep.cs;
    if (!c) { el.className = 'ti-cs oculto'; el.innerHTML = ''; return alertas; }
    var mot = c.t.charAt(0).toUpperCase() + c.t.slice(1);
    if (c.k === 'trav') mot = mot.replace(/\.?$/, '.');
    pintarConselho(c.k, c.k, c.rot, mot);
    var resto = sep.resto;
    // "Passar adiante" por "pode cair": o alerta "Pode cair…" seria repetido.
    if (c.k === 'pass' && /pode cair/i.test(c.t)) {
      resto = resto.filter(function (x) { return !/^pode cair/i.test(String(x[0] || '')); });
    }
    // Giro vermelho só vinha no "Risco:" do conselho; fica nos Alertas se o
    // conselho não for justamente por ele.
    if (/giro vermelho/.test(c.rk) && !/giro vermelho/i.test(c.t)) {
      resto = resto.concat([['Giro vermelho: o item está parado', 'warn']]);
    }
    return resto;
  }

  function fechar() {
    clearTimeout(timer);
    atual = null;
    $('tela-item').classList.add('oculto');
    document.documentElement.classList.remove('ti-aberta');
  }

  function abrir(o) {
    var t = $('tela-item');
    if (!t || !o || !o.id) return;
    var id = String(o.id);
    clearTimeout(timer);
    atual = { id: id, remover: typeof o.remover === 'function' ? o.remover : null, o: o };
    $('ti-nome').textContent = o.nome || 'Item ' + id;
    $('ti-nums').innerHTML = faixaNums(null);
    var th = $('ti-thumb');
    if (o.thumb) { th.src = o.thumb; th.classList.remove('oculto'); }
    else { th.removeAttribute('src'); th.classList.add('oculto'); }
    var alertas = o.alertas;
    if (!alertas) {
      var cp = conselhoDoPerfil(id);
      atual.fora = cp == null;
      if (cp) alertas = [[cp, 'sub']];
    }
    bloco('ti-alertas', 'Alertas', mostrarConselho(id, alertas), function () { return '!'; });
    bloco('ti-mud', o.tituloMud || 'Mudanças', o.mudancas, function (c) { return c === 'pos' ? '▲' : c === 'neg' ? '▼' : '•'; });
    $('ti-rol').href = 'https://www.rolimons.com/item/' + id;
    $('ti-rbx').href = 'https://www.roblox.com/catalog/' + id;
    $('ti-remover').classList.toggle('oculto', !atual.remover);
    $('ti-cacar').classList.toggle('oculto', !window.thCacar);
    marcarAlvo();
    $('ti-card').innerHTML = '<div class="ct-esq"></div><div class="ct-nota">Buscando os dados do item…</div>';
    t.classList.remove('oculto');
    t.scrollTop = 0;
    document.documentElement.classList.add('ti-aberta');
    // Pede ao Scriptable pela ponte (o endereço é barrado lá; só a página do item sai).
    var f = document.createElement('iframe');
    f.style.display = 'none';
    f.src = PONTE + 'cartao?id=' + encodeURIComponent(id) + '&t=' + Date.now();
    document.body.appendChild(f);
    setTimeout(function () { if (f.parentNode) f.parentNode.removeChild(f); }, 5000);
    timer = setTimeout(function () {
      if (atual && atual.id === id) $('ti-card').innerHTML = erroHtml('Os dados deste item não chegaram.');
    }, 20000);
  }

  // v7.8: botão de alvo. Os alvos ficam na aba Anúncios (window.thAlvos, que
  // grava no iPhone); sem ela (Avaliar com erro), o botão não aparece.
  function marcarAlvo() {
    var b = $('ti-alvo');
    if (!atual || !window.thAlvos) { b.classList.add('oculto'); return; }
    var on = window.thAlvos.tem(atual.id);
    b.classList.toggle('on', on);
    b.setAttribute('aria-pressed', on ? 'true' : 'false');
    $('ti-alvo-t').textContent = on ? 'Alvo ✓' : 'Marcar alvo';
    b.setAttribute('aria-label', on ? 'Tirar dos alvos' : 'Marcar alvo');
    b.classList.remove('oculto');
  }
  $('ti-alvo').addEventListener('click', function () {
    if (!atual || !window.thAlvos) return;
    window.thAlvos.alternar(atual.id);
    marcarAlvo();
  });

  $('ti-cacar').addEventListener('click', function () {
    if (atual && window.thCacar) window.thCacar(atual.id);
  });
  $('ti-voltar').addEventListener('click', fechar);
  // v7.9 (ES-3): "Tentar de novo" pede os dados do mesmo item outra vez.
  $('ti-card').addEventListener('click', function (ev) {
    if (!ev.target.closest || !ev.target.closest('#ti-tentar') || !atual || !atual.o) return;
    abrir(atual.o);
  });
  $('ti-remover').addEventListener('click', function () {
    var r = atual && atual.remover;
    fechar();
    if (r) r();
  });

  window.receberCartao = function (res) {
    var d = $('diag-cartao');
    if (d && res) d.textContent = 'Tela do item ' + res.id + ': ' + (res.erro || (res.diag || []).join(' · '));
    if (!res || !atual || String(res.id) !== atual.id) return;
    clearTimeout(timer);
    // v7.8: RAP primeiro. v7.9 (IT-1): os números saíram da linha cinza embaixo
    // do nome e foram para a faixa grande (vendas/dia, RAP, Value, Best).
    $('ti-nums').innerHTML = faixaNums(res.erro ? { rap: null, value: null, best: null, vendasDia: null } : res);
    $('ti-card').innerHTML = desenhar(res);
    var dc = atual.fora && !res.erro ? decidirPegar(res) : null;
    if (dc) pintarConselho(dc[0], dc[1], dc[2], dc[3]);
  };
  window.thItem = { abrir: abrir, fechar: fechar };
}

// v7.9: giroJson = parametrosGiro (a régua de giro pinta as vendas/dia).
function script(ponteJson, giroJson) {
  return '<script>\n' + giroCor.toString() + '\n(' + paginaItem.toString() + ')(' + ponteJson + ', ' + (giroJson || 'null') + ');\n</script>';
}

module.exports = {
  carregar, lerPagina, tela, css, script, extrairVar, serieDoHistorico, porDia, demandaPorVendas,
  lerGuardados, gravarGuardados, entrada, guardarPagina, marcarFalhaPagina, CARTAO_FALHA_H, guardarBest, paginaGuardada, linha, linhas, MIRA, RBX,
  opFaixas, reguaOp,
  giroCor, classeGiro, parametrosGiro, notaItem, parametrosNota, ICONES, ic,
};
