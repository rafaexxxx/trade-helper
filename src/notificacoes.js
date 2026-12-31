// v6.2: notificação-resumo do widget (só a conta principal).
// Quando o widget atualiza, avisa numa notificação só:
//  - anúncio novo que PEDE item seu, com a mesma análise da aba Anúncios (criarAnalisador);
//  - item seu que virou projected ou ficou com demanda terrível.
// No máximo NOTIF_MAX_DIA notificações de anúncio por dia. Os itens desmarcados em
// "Meus itens" (dados/meusitens.json) não entram em aviso nenhum de anúncio.
// Regra do Rafael (v6.15, "chegavam demais"; 28/12: mais avisos de overpay), para os
// PEDIDOS (anúncio que pede itens seus):
//  - "Vale muito" (nível 4) no seu upgrade ou no seu downgrade;
//  - overpay: abaixo disso, ou 1 por 1, com ganho a partir de NOTIF_OVERPAY_MIN_PCT
//    e NOTIF_OVERPAY_MIN_VALUE; no máximo NOTIF_OVERPAY_MAX_DIA por dia;
//  - nada de hyped nem de value muito acima do RAP (ANUNCIO_RISCO_VALUE_PCT) no que
//    você recebe; a mesma pessoa ou trade igual espera NOTIF_REPETIR_H;
//  - e só se o item principal que você recebe (o de maior value) GIRA: vendas/dia
//    guardadas (dados/cartoes.json) a partir de 1/dia; sem elas, demanda do
//    Rolimon's Normal ou melhor; sem nenhum dado, não avisa. O widget não busca
//    página nenhuma: só lê o que o painel já guardou.
// v8.7.0: itens seus que dispararam (disparos.js) entram no mesmo resumo, uma
// linha "🚀 Nome: RAP +52% em 24 h" por item (v8.16: "📉" para queda); se virou
// projected, só essa linha.
// Nada se repete: o que já foi visto fica em dados/notificacoes.json.
// v8.16: a notificação só fala de item SEU: anúncio que pede item seu (as
// sugestões de anúncios aleatórios saíram), RAP subiu/caiu forte, value
// subiu/caiu (disparos.js) e saída do hold (chegada.agendarHold, agendada).
// Silêncio (config.js): anúncios desse horário são descartados; os alertas de
// risco esperam o silêncio acabar.
// v8.27 (LC-1): value de um item marcado como Alvo mudou (disparos.mudancasAlvos):
// uma notificação curta por mudança, fora do resumo; conta no NOTIF_MAX_DIA (que
// passa a valer para anúncio + alvo juntos) e espera o silêncio acabar.
// v8.28 (LC-2, exceção do Rafael à regra de 10/12): anúncio que OFERECE um item
// marcado como Alvo e cuja trade FECHA (a mesma conta da aba: AN.contaAlvo, seus
// itens livres + Robux até o saldo salvo no Perfil; "Ainda não alcança" não avisa).
// Uma notificação curta por anúncio, fora do resumo; mesma idade máxima, silêncio
// e "já visto" dos outros anúncios; conta no NOTIF_MAX_DIA.
// Tocar na notificação abre o Trade Helper no anúncio ou no item do título.
const anuncios = require('anuncios');
const avaliador = require('avaliador');
const analise = require('analise');
const hist = require('historico');
const cartao = require('cartao');
const velho = require('velho');
const disparos = require('disparos');

const ARQ = 'notificacoes';

function ler(store) {
  const d = store.ler(ARQ) || {};
  return {
    iniciado: d.iniciado || 0,
    // id do anúncio -> data (já analisado ou descartado: não volta mais)
    anuncios: d.anuncios && typeof d.anuncios === 'object' ? d.anuncios : {},
    // "assetId|motivo" -> data do aviso (some quando o risco some, para avisar de novo se voltar)
    riscos: d.riscos && typeof d.riscos === 'object' ? d.riscos : {},
    // v6.21: { d: dia local, n: notificações de anúncio já enviadas nele, o: as só de overpay }
    dia: d.dia && typeof d.dia === 'object' ? d.dia : null,
    // pessoa ou trade (chavesDoAviso) -> data do último aviso
    avisados: d.avisados && typeof d.avisados === 'object' ? d.avisados : {},
    ultima: d.ultima || null,
  };
}

// v9: as chaves de "Avisos no iPhone" (Ajustes), em dados/avisos.json. over = anúncios
// (pedido de item dele e metas); mudou = o que aconteceu com os itens (value, RAP, risco,
// saída do hold). Sem o arquivo, tudo ligado.
const ARQ_LIGADOS = 'avisos';
function lerLigados(store) {
  let d = null;
  try {
    d = store.ler(ARQ_LIGADOS);
  } catch (e) {
    // sem ler: tudo ligado
  }
  return { over: !d || d.over !== 0, mudou: !d || d.mudou !== 0 };
}
function gravarLigados(store, qual, on) {
  const d = lerLigados(store);
  d[qual] = on;
  store.gravar(ARQ_LIGADOS, { over: d.over ? 1 : 0, mudou: d.mudou ? 1 : 0 });
}

function diaLocal(ms) {
  const d = new Date(ms);
  return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate();
}

function emSilencio(ms, cfg) {
  const ini = cfg.SILENCIO_INICIO_H;
  const fim = cfg.SILENCIO_FIM_H;
  if (!(ms > 0) || ini === fim) return false;
  const h = new Date(ms).getHours();
  return ini < fim ? h >= ini && h < fim : h >= ini || h < fim;
}

// Riscos de agora, agrupando as cópias: { "assetId|motivo": { nome, motivo, n } }
function riscosAtuais(itens) {
  const r = {};
  function add(i, motivo) {
    const k = i.assetId + '|' + motivo;
    if (r[k]) r[k].n++;
    else r[k] = { id: String(i.assetId), nome: i.nome, motivo, n: 1 };
  }
  for (const i of itens) {
    if (i.projected) add(i, 'projected');
    if (i.demanda === 0) add(i, 'demanda');
  }
  return r;
}

// "Vale muito" (nível 4) no seu upgrade ou no seu downgrade.
function ehForte(r) {
  return (r.tipo === 'upgrade' || r.tipo === 'downgrade') && r.v.nivel === 4;
}

// Overpay abaixo do "Vale muito" ou no 1 por 1. No downgrade, a regra dos adds dele:
// no máximo ANUNCIO_ADDS_MAX itens pequenos.
function ehOverpay(r, cfg) {
  if (r.pct == null || r.pct < cfg.NOTIF_OVERPAY_MIN_PCT) return false;
  if (r.tr.value - r.td.value < cfg.NOTIF_OVERPAY_MIN_VALUE) return false;
  const valor = avaliador.compartilhadas.valorEfetivo;
  return r.rec.filter((i) => valor(i) <= cfg.ANUNCIO_ADD_MAX_VALUE).length <= cfg.ANUNCIO_ADDS_MAX;
}

// Item recebido com preço que pode cair: hyped, ou value muito acima do maior entre
// RAP e Best guardado (a mesma conta do sinal ↓ da aba). Os adds não contam no value.
function precoInflado(rec, guardados, cfg) {
  for (const i of rec) {
    if (i.hyped) return 'oferece item hyped';
    if (i.value == null || i.value <= cfg.ANUNCIO_ADD_MAX_VALUE) continue;
    const ln = guardados ? cartao.linha(guardados, i.id) : null;
    const ref = Math.max(i.rap, (ln && ln.b) || 0);
    if (i.value >= ref * (1 + cfg.ANUNCIO_RISCO_VALUE_PCT / 100)) return 'value muito acima do RAP';
  }
  return null;
}

// Pessoa e trade (mesmos itens e Robux), para não avisar de novo a repostagem.
function chavesDoAviso(r) {
  const ids = (l) => l.map((i) => i.id).sort().join(',');
  const k = ['t' + ids(r.dou) + '>' + ids(r.rec) + '>' + (r.robux || 0)];
  if (r.ad[2]) k.push('u' + r.ad[2]);
  return k;
}

// v6.15: o item principal recebido gira? true, false ou null (sem dado).
// Mesma regra do selo "gira"/"parado" da aba Anúncios (a partir de Normal na
// escala das vendas/dia); sem vendas guardadas, a demanda do Rolimon's.
function giroDoPrincipal(rec, guardados) {
  let m = null;
  const valor = (i) => (i.value != null ? i.value : i.rap || 0);
  for (const i of rec || []) if (!m || valor(i) > valor(m)) m = i;
  if (!m) return null;
  const ln = guardados ? cartao.linha(guardados, m.id) : null;
  if (ln && ln.v != null) return cartao.demandaPorVendas(ln.v) >= 2;
  if (typeof m.dem === 'number' && m.dem >= 0) return m.dem >= 2;
  return null;
}

// Saldo de Robux para trade salvo no Perfil (dados/robux.json, o mesmo do spam.js).
function saldoRobux(store) {
  try {
    const d = store.ler('robux');
    const n = Math.floor(Number(d && d.saldo));
    return n > 0 && n < 1e9 ? n : 0;
  } catch (e) {
    return 0;
  }
}

// v8.28 (LC-2): o anúncio oferece um alvo e a trade fecha? Mesma escolha da aba
// (anuncios-pagina comAlvo): entre os alvos que fecham, o de maior value.
// Volta { ad, item, dou, robux, pct } ou null.
function alvoQueFecha(ad, A, D, alvos, saldo) {
  if (!alvos.length || (A.meuId && ad[2] === A.meuId)) return null;
  const { itemDoCatalogo, valorEfetivo } = avaliador.compartilhadas;
  let melhor = null;
  for (const id of ad[4] || []) {
    if (alvos.indexOf(String(id)) < 0) continue;
    const t = itemDoCatalogo(D.catalogo, id);
    const c = t && A.contaAlvo(t, '');
    if (!c || c.falta || !c.dou.length || (c.robux || 0) > saldo) continue;
    const vb = valorEfetivo(t);
    if (!melhor || vb > melhor.vb) melhor = { ad, item: t, vb, dou: c.dou, robux: c.robux || 0, pct: c.pct };
  }
  return melhor;
}

// Analisa os anúncios novos (os mais recentes primeiro) até o limite de tempo.
// Retorna os que passam na régua e giram, e quantos ficaram para a próxima atualização.
// v8.28 (LC-2): e os que oferecem um alvo com trade que fecha (comAlvo).
// v9: fama = { assetId: pessoas } desta busca (anuncios.carregar), para a nota do item.
function analisarNovos(pendentes, o, limite, fama) {
  const cfg = o.cfg;
  const bons = [];
  const comAlvo = [];
  const vistos = [];
  // v6.21: quantos anúncios caíram em cada filtro (para o Diagnóstico).
  const corte = {};
  const cortar = (motivo) => { corte[motivo] = (corte[motivo] || 0) + 1; };
  let faltaram = 0;
  let alvos = [];
  try {
    alvos = anuncios.lerAlvos(o.store);
  } catch (e) {
    // sem o arquivo: nenhum alvo
  }
  // Peneira barata ANTES de montar o catálogo e ler o retrato de 24h (o mais pesado):
  // só segue o anúncio que pede apenas itens seus livres ou que oferece um alvo.
  const livres = {};
  o.itens.forEach((i) => { if (!i.hold) livres[String(i.assetId)] = 1; });
  const chances = pendentes.filter((ad) => {
    if (ad[6].length && ad[6].every((id) => livres[id])) return true;
    if (ad[4].some((id) => alvos.indexOf(String(id)) >= 0)) return true;
    vistos.push(ad);
    cortar('não pede só itens seus livres');
    return false;
  });
  if (!chances.length) return { bons, comAlvo, vistos, faltaram, corte };
  let guardados = null;
  try {
    guardados = cartao.lerGuardados(o.store);
  } catch (e) {
    // sem as vendas guardadas: fica só a demanda do Rolimon's
  }
  let base = null;
  try {
    base = hist.baseCatalogo24h(o.dirDados, o.agora);
  } catch (e) {
    // sem a variação de 24h do RAP (a regra do RAP subindo fica de fora)
  }
  const D = avaliador.prepararDados(o.dados.rolimons, o.itens, base, {});
  const A = anuncios.criarAnalisador(D, avaliador.parametros(cfg), anuncios.parametros(cfg, o.dados.usuario.id));
  let ocultos = {};
  try {
    ocultos = anuncios.ocultosDe(o.store, o.dados.usuario.id);
  } catch (e) {
    // sem o arquivo: todos os itens contam
  }
  A.montarMeus(D.inventario, ocultos);
  const saldo = saldoRobux(o.store);
  const nota = cartao.parametrosNota(cfg);
  chances.sort((x, y) => y[1] - x[1]);
  for (const ad of chances) {
    if (Date.now() > limite) {
      faltaram++;
      continue;
    }
    // v8.2.1: anúncio de quem já trocou o item (conferido pelo painel, sem trade boa
    // ou com "Trocou o item") não notifica: o painel o esconde ou troca por outra trade.
    if (velho.ehVelho(o.store, ad, D.catalogo)) {
      vistos.push(ad);
      cortar('anúncio velho (já trocou o item)');
      continue;
    }
    // v8.16: só avisa anúncio que PEDE item seu (a trade exata do pedido). As
    // sugestões com itens aleatórios saíram da notificação (ficam só na aba).
    vistos.push(ad);
    // v8.28 (LC-2): alvo num anúncio que fecha (vale mesmo sem pedir item seu).
    let al = null;
    try {
      al = alvoQueFecha(ad, A, D, alvos, saldo);
    } catch (e) {
      cortar('erro na conta do alvo');
    }
    if (al) comAlvo.push(al);
    if (!ad[6].length) {
      cortar('não pede item seu');
      continue;
    }
    let r;
    try {
      r = A.analisar(ad, '', '', null, true);
    } catch (e) {
      r = { descarte: 'erro na análise' };
    }
    if (r.descarte) {
      cortar(r.descarte);
      continue;
    }
    r.forte = ehForte(r);
    if (!r.forte && !ehOverpay(r, cfg)) {
      cortar('ganho abaixo do mínimo do aviso');
      continue;
    }
    const inflado = precoInflado(r.rec, guardados, cfg);
    if (inflado) {
      cortar(inflado);
      continue;
    }
    // v9: item de nota negativa no Recebo: a aba esconde a trade, então não avisa.
    const ruim = r.rec.some((i) => {
      const ln = guardados ? cartao.linha(guardados, i.id) : null;
      return cartao.notaItem(i, ln && ln.v, ln && ln.b, fama ? fama[i.id] || 0 : null, nota) < 0;
    });
    if (ruim) {
      cortar('recebe item de nota ruim');
      continue;
    }
    // O item principal tem que girar.
    const gira = giroDoPrincipal(r.rec, guardados);
    if (gira == null) cortar('sem dado de giro');
    else if (!gira) cortar('item principal parado');
    else bons.push(r);
  }
  return { bons, comAlvo, vistos, faltaram, corte };
}

// Textos da notificação (formato aprovado: título com a contagem, o melhor
// anúncio em destaque, "+N outros", e os alertas de risco).
function nomesLado(itens) {
  const nomes = [];
  itens.forEach((i) => { if (nomes.indexOf(i.nome) < 0) nomes.push(i.nome); });
  if (itens.length === 1) return nomes[0];
  if (nomes.length === 1) return itens.length + '× ' + nomes[0];
  if (itens.length === 2) return nomes.join(' + ');
  return itens.length + ' itens';
}

// v8.8.0: a % do ponto de vista dele (igual à aba Anúncios): "ganho 9%", "pago 2,1%"
// (negativa num upgrade) ou "perco 3%" (perda fora de upgrade).
function pctPov(p, tipo) {
  if (p > 0.049) return 'ganho ' + analise.fmtPct(p);
  if (p < -0.049) return (tipo === 'upgrade' ? 'pago ' : 'perco ') + analise.fmtPct(-p);
  return 'sem diferença';
}

// Ganho que ordena os avisos.
function ganhoDoAviso(r) {
  return r.pct == null ? -1e9 : r.pct;
}

// "há 12 min" (ms = quando o anúncio foi postado).
function haQuanto(ms) {
  const min = Math.max(0, Math.floor((Date.now() - ms) / 60000));
  if (min < 1) return 'agora mesmo';
  return min < 90 ? 'há ' + min + ' min' : 'há ' + Math.round(min / 60) + ' h';
}

// O que ele oferece; com 3 ou 4 itens, o maior e quantos mais.
function nomesOferta(itens) {
  if (itens.length < 3) return nomesLado(itens);
  const valor = avaliador.compartilhadas.valorEfetivo;
  const maior = itens.reduce((m, i) => (valor(i) > valor(m) ? i : m));
  return maior.nome + ' + ' + (itens.length - 1) + ' itens';
}

// Três linhas (título, subtítulo e corpo):
// "🟢 fulano quer seu Verdant Crown" / "+1.500 (+33,3%) · há 12 min" / "Oferece X + Y (total 6.000)".
// No upgrade em que você paga: "você paga 1.000 a mais (3,5%)".
function linhaAnuncio(r) {
  const dif = r.tr.value - r.td.value;
  const pct = r.pct == null ? 0 : r.pct;
  const ganho = dif < 0 ? 'você paga ' + analise.fmtNum(-dif) + ' a mais (' + analise.fmtPct(-pct) + ')'
    : dif > 0 ? '+' + analise.fmtNum(dif) + ' (' + analise.fmtPctSinal(pct) + ')' : 'sem diferença';
  const oferta = nomesOferta(r.rec) + (r.robux > 0 ? ' + ' + analise.fmtNum(r.robux) + ' Robux' : '');
  return '🟢 ' + (r.ad[3] || 'Alguém') + ' quer ' + (r.dou.length === 1 ? 'seu ' : 'seus ') + nomesLado(r.dou) +
    '\n' + ganho + ' · ' + haQuanto(r.ad[1]) +
    '\nOferece ' + oferta + ' (total ' + analise.fmtNum(r.tr.value) + ')';
}

function linhaRisco(x) {
  return '⚠️ ' + x.nome + (x.n > 1 ? ' (' + x.n + ' cópias)' : '') +
    (x.motivo === 'projected' ? ' virou projected' : ' está com demanda terrível');
}

// v8.7.0: "🚀 Tixplosion: RAP +52% em 24 h" (uma linha por item; até 3, o resto vira "+N").
function linhasDisparo(disp) {
  // v8.16: 📉 para queda (RAP/value caiu), 🚀 para o resto.
  const queda = (x) => x.motivo === 'queda' || x.motivo === 'valuecaiu';
  const linhas = disp.slice(0, 3).map((x) => (queda(x) ? '📉 ' : '🚀 ') + x.nome + ': ' + x.texto);
  if (disp.length > 3) {
    const n = disp.length - 3;
    linhas.push('+' + n + (n === 1 ? ' outro item mudou' : ' outros itens mudaram'));
  }
  return linhas;
}

function montarTexto(bons, riscos, disp) {
  const linhas = [];
  if (bons.length) {
    // Já vêm em ordem: o maior ganho primeiro.
    linhas.push(linhaAnuncio(bons[0]));
    const resto = bons.length - 1;
    if (resto) linhas.push('+' + resto + (resto === 1 ? ' outro anúncio bom' : ' outros anúncios bons'));
  }
  linhasDisparo(disp || []).forEach((x) => linhas.push(x));
  riscos.slice(0, 2).forEach((x) => linhas.push(linhaRisco(x)));
  if (riscos.length > 2) {
    const n = riscos.length - 2;
    linhas.push('+' + n + (n === 1 ? ' outro alerta de risco' : ' outros alertas de risco'));
  }
  // v8.26 (NT-1): o título é o 1º aviso; o corpo traz o resto.
  // v8.26.3 (NT-R2): quando o 1º aviso é um anúncio, a 2ª linha dele vira o subtítulo.
  const todas = linhas.join('\n').split('\n');
  const sub = bons.length && todas.length > 1 ? todas[1] : '';
  return { titulo: todas[0], subtitulo: sub, corpo: todas.slice(sub ? 2 : 1).join('\n') };
}

// extra (opcional) = o que o toque abre: { anuncio: id } ou { item: assetId }. Vai no
// userInfo e no openURL (o painel lê os dois em pedidoDeAbertura).
async function enviar(texto, aba, extra) {
  const n = new Notification();
  n.title = texto.titulo;
  n.subtitle = texto.subtitulo || '';
  n.body = texto.corpo;
  n.threadIdentifier = 'trade-helper';
  const info = Object.assign({ aba: aba || 'inv' }, extra || {});
  n.userInfo = info;
  // O toque abre o próprio script; o painel lê ?aba=&anuncio=&item= (args.queryParameters).
  try {
    n.openURL = 'scriptable:///run/' + encodeURIComponent(Script.name()) + '?' +
      Object.keys(info).map((k) => k + '=' + encodeURIComponent(info[k])).join('&');
  } catch (e) {
    // sem openURL: o toque segue o padrão do Scriptable
  }
  await n.schedule();
}

// o = { store, cfg, dados, itens, dirDados, agora }. Retorna um resumo para o Diagnóstico.
async function verificar(o) {
  const cfg = o.cfg;
  const store = o.store;
  const t0 = Date.now();
  // v8.7.0: itens disparando (a marca na aba Perfil vale mesmo com as notificações
  // desligadas; o aviso na notificação vem mais abaixo).
  let ativosDisparo = {};
  let erroDisparo = null;
  try {
    ativosDisparo = disparos.atualizar(o);
  } catch (e) {
    erroDisparo = e.message || String(e);
  }
  // v8.27 (LC-1): value dos alvos (lê sempre, para o "último visto" seguir em dia).
  let mudAlvos = [];
  let erroAlvos = null;
  try {
    mudAlvos = disparos.mudancasAlvos(o);
  } catch (e) {
    erroAlvos = e.message || String(e);
  }
  if (!cfg.NOTIFICACOES_LIGADAS) return 'desligadas no config.js';
  if (typeof Notification === 'undefined') return 'Notification indisponível neste contexto';
  // Com os values de um cache antigo, a análise poderia avisar coisa errada.
  if (o.dados.origem && o.dados.origem.values === 'cache-antigo') return "pulou: values do Rolimon's de um cache antigo";
  // Lista de itens velha (mais de 30 min): avisaria "Seu X" de item que já pode ter ido embora.
  if (o.dados.origem && o.dados.origem.dadosVelhos) return 'pulou: lista de itens de um cache antigo';

  const ligados = lerLigados(store);
  // Desligado: o que mudou conta como visto (não chega tudo de uma vez ao ligar).
  if (!ligados.mudou && mudAlvos.length) {
    try {
      disparos.marcarAlvosAvisados(store, mudAlvos);
    } catch (e) {
      erroAlvos = e.message || String(e);
    }
    mudAlvos = [];
  }
  const est = ler(store);
  const primeira = !est.iniciado;
  const silencio = emSilencio(o.agora, cfg);
  const L = [];

  // 1. Riscos dos seus itens. Na primeira vez só registra o que já existe
  // (você já conhece esses itens); depois, avisa só o que aparecer de novo.
  const atuais = riscosAtuais(o.itens);
  for (const k of Object.keys(est.riscos)) if (!atuais[k]) delete est.riscos[k];
  const riscos = [];
  for (const k of Object.keys(atuais)) {
    if (est.riscos[k]) continue;
    if (primeira || !ligados.mudou) est.riscos[k] = o.agora;
    else if (!silencio) {
      est.riscos[k] = o.agora;
      riscos.push(atuais[k]);
    }
  }

  // 2. Anúncios novos (mesmo arquivo e cache da aba Anúncios).
  let bons = [];
  let comAlvo = [];
  const res = await anuncios.carregar(store, cfg);
  const idadeMax = cfg.NOTIF_ANUNCIO_IDADE_MAX_MIN * 60000;
  const pendentes = [];
  let descartados = 0;
  for (const ad of res.lista) {
    if (est.anuncios[ad[0]]) continue;
    if (!ligados.over || silencio || emSilencio(ad[1], cfg) || o.agora - ad[1] > idadeMax) {
      est.anuncios[ad[0]] = ad[1];
      descartados++;
    } else {
      pendentes.push(ad);
    }
  }
  // v6.21: limite de notificações de anúncio por dia (zera à meia-noite).
  const hoje = diaLocal(o.agora);
  if (!est.dia || est.dia.d !== hoje) est.dia = { d: hoje, n: 0, o: 0 };
  let faltaram = 0;
  let corte = {};
  if (pendentes.length && est.dia.n >= cfg.NOTIF_MAX_DIA) {
    // Sem vaga hoje: nem analisa (poupa o widget); ficam como vistos, só na aba.
    pendentes.forEach((ad) => { est.anuncios[ad[0]] = ad[1]; });
    L.push('limite do dia: ' + pendentes.length + ' anúncios sem análise');
    pendentes.length = 0;
  }
  if (pendentes.length) {
    const r = analisarNovos(pendentes, o, t0 + cfg.NOTIF_TEMPO_MAX_S * 1000, res.fama);
    r.vistos.forEach((ad) => { est.anuncios[ad[0]] = ad[1]; });
    bons = r.bons;
    comAlvo = r.comAlvo;
    faltaram = r.faltaram;
    corte = r.corte;
  }
  const limite = o.agora - (cfg.ANUNCIOS_GUARDAR_HORAS + 1) * 3600000;
  for (const id of Object.keys(est.anuncios)) if (!(est.anuncios[id] >= limite)) delete est.anuncios[id];

  // 3. v8.7.0: itens disparando ainda não avisados (esperam o silêncio acabar,
  // como os riscos). Item que virou projected: só a linha do disparo, sem o "⚠️".
  // Marca como avisado, então vem DEPOIS da busca e da análise dos anúncios: se o iOS
  // cortar o widget nelas, o aviso não se perde.
  let disp = [];
  if (!silencio) {
    try {
      disp = disparos.separarParaAviso(store, ativosDisparo);
      if (!ligados.mudou) disp = [];
    } catch (e) {
      erroDisparo = e.message || String(e);
    }
  }
  const idsProjected = {};
  disp.forEach((x) => { if (x.motivo === 'projected') idsProjected[x.id] = 1; });
  const riscosTexto = riscos.filter((x) => !(x.motivo === 'projected' && idsProjected[x.id]));

  L.push('anúncios: ' + res.lista.length + ' guardados (' + res.origem + (res.erro ? ', erro: ' + res.erro : '') + '), ' +
    (pendentes.length - faltaram) + ' analisados agora, ' + bons.length + ' bons que giram' +
    (faltaram ? ', ' + faltaram + ' ficaram para a próxima' : '') + ', ' + descartados + ' descartados (velhos/silêncio)');
  L.push('riscos: ' + Object.keys(atuais).length + ' agora, ' + riscos.length + ' novos' + (primeira ? ' (primeira vez: só registrou)' : ''));
  L.push('disparos: ' + Object.keys(ativosDisparo).length + ' ativos, ' + disp.length + ' novos' + (erroDisparo ? ' (erro: ' + erroDisparo + ')' : ''));
  if (silencio) L.push('em silêncio');

  // Overpay tem a própria cota no dia; o que passar já foi marcado como visto e fica
  // só na aba.
  if ((est.dia.o || 0) >= cfg.NOTIF_OVERPAY_MAX_DIA) {
    const antes = bons.length;
    bons = bons.filter((r) => r.forte);
    if (bons.length < antes) L.push('limite de overpay do dia: ' + (antes - bons.length) + ' só na aba');
  }
  // O mesmo anúncio não avisa duas vezes: se já vai no resumo, fica só lá.
  const noResumo = {};
  bons.forEach((r) => { noResumo[r.ad[0]] = 1; });
  comAlvo = comAlvo.filter((x) => !noResumo[x.ad[0]]);
  // O maior ganho primeiro, sem pessoa nem trade repetida (nem de avisos anteriores).
  const repetirDesde = o.agora - cfg.NOTIF_REPETIR_H * 3600000;
  for (const k of Object.keys(est.avisados)) if (!(est.avisados[k] >= repetirDesde)) delete est.avisados[k];
  const nesta = {};
  const antesRep = bons.length;
  bons.sort((x, y) => ganhoDoAviso(y) - ganhoDoAviso(x));
  bons = bons.filter((r) => {
    const ks = chavesDoAviso(r);
    if (ks.some((k) => est.avisados[k] || nesta[k])) return false;
    ks.forEach((k) => { nesta[k] = 1; });
    return true;
  });
  if (bons.length < antesRep) L.push('repetidos (pessoa ou trade): ' + (antesRep - bons.length));
  const soOverpay = bons.length > 0 && !bons.some((r) => r.forte);
  if (bons.length) {
    est.dia.n++;
    if (soOverpay) est.dia.o = (est.dia.o || 0) + 1;
    // Só o do título conta como avisado: os do "+N" podem voltar numa repostagem.
    chavesDoAviso(bons[0]).forEach((k) => { est.avisados[k] = o.agora; });
  }
  // v8.27 (LC-1): uma notificação curta por alvo cujo value mudou. Conta no mesmo
  // limite do dia; no silêncio ou sem vaga, a mudança espera (não se perde).
  let alvosEnviar = [];
  if (!silencio && mudAlvos.length) {
    const vagas = Math.max(0, cfg.NOTIF_MAX_DIA - est.dia.n);
    alvosEnviar = mudAlvos.slice(0, vagas);
    est.dia.n += alvosEnviar.length;
    try {
      disparos.marcarAlvosAvisados(store, alvosEnviar);
    } catch (e) {
      erroAlvos = e.message || String(e);
      est.dia.n -= alvosEnviar.length;
      alvosEnviar = [];
    }
  }
  L.push('alvos: ' + mudAlvos.length + ' com value mudado, ' + alvosEnviar.length + ' avisados agora' + (erroAlvos ? ' (erro: ' + erroAlvos + ')' : ''));
  // v8.28 (LC-2): alvo num anúncio que fecha. O anúncio já foi marcado como visto
  // (não repete); o que passar do limite do dia fica só na aba. O maior ganho primeiro.
  comAlvo.sort((x, y) => y.pct - x.pct);
  // A mesma pessoa repostando o mesmo alvo espera NOTIF_REPETIR_H, como nos outros
  // anúncios (cada repostagem tem id novo e gastava o limite do dia).
  const chaveAlvo = (x) => 'a' + x.item.id + 'u' + x.ad[2];
  const antesAlvo = comAlvo.length;
  comAlvo = comAlvo.filter((x) => {
    if (!x.ad[2]) return true;
    const k = chaveAlvo(x);
    if (est.avisados[k] || nesta[k]) return false;
    nesta[k] = 1;
    return true;
  });
  if (comAlvo.length < antesAlvo) L.push('alvos repetidos (mesma pessoa): ' + (antesAlvo - comAlvo.length));
  const vagasAnuncioAlvo = Math.max(0, cfg.NOTIF_MAX_DIA - est.dia.n);
  const anunciosAlvo = comAlvo.slice(0, vagasAnuncioAlvo);
  est.dia.n += anunciosAlvo.length;
  anunciosAlvo.forEach((x) => { if (x.ad[2]) est.avisados[chaveAlvo(x)] = o.agora; });
  L.push('alvo em anúncio que fecha: ' + comAlvo.length + ', ' + anunciosAlvo.length + ' avisados agora' +
    (comAlvo.length > anunciosAlvo.length ? ' (' + (comAlvo.length - anunciosAlvo.length) + ' só na aba: limite do dia)' : ''));
  L.push('notificações hoje: ' + est.dia.n + '/' + cfg.NOTIF_MAX_DIA + ' (overpay ' + (est.dia.o || 0) + '/' + cfg.NOTIF_OVERPAY_MAX_DIA + ')');
  const cortes = Object.keys(corte).sort((x, y) => corte[y] - corte[x]);
  if (cortes.length) L.push('cortados: ' + cortes.map((m) => corte[m] + ' ' + m).join(', '));

  // Grava ANTES de enviar: se o widget for interrompido, nada é avisado duas vezes.
  est.iniciado = est.iniciado || o.agora;
  let enviada = null;
  let erroEnvio = null;
  const tem = bons.length || riscosTexto.length || disp.length;
  est.ultima = { em: o.agora, ms: Date.now() - t0, resumo: L.join(' · '), enviada: tem || alvosEnviar.length || anunciosAlvo.length ? 'enviando' : 'nada novo' };
  store.gravar(ARQ, est);

  if (tem) {
    const texto = montarTexto(bons, riscosTexto, disp);
    // O toque abre o que está no título: o anúncio (bons[0], já em ordem) ou o item.
    const alvoToque = bons.length ? { anuncio: String(bons[0].ad[0]) } : { item: String((disp[0] || riscosTexto[0]).id) };
    try {
      await enviar(texto, bons.length ? 'anuncios' : 'inv', alvoToque);
      enviada = texto.titulo;
    } catch (e) {
      erroEnvio = e.message || String(e);
      // DD-11: não saiu: não conta no limite do dia e nada fica como "já visto"
      // (tenta de novo na próxima atualização do widget).
      if (bons.length) {
        est.dia.n--;
        if (soOverpay) est.dia.o--;
        chavesDoAviso(bons[0]).forEach((k) => { delete est.avisados[k]; });
      }
      bons.forEach((r) => { delete est.anuncios[r.ad[0]]; });
      riscos.forEach((x) => { delete est.riscos[x.id + '|' + x.motivo]; });
      try {
        disparos.desfazerAviso(store, disp);
      } catch (e2) {
        // sem desfazer: só estes disparos ficam sem aviso
      }
    }
    est.ultima.enviada = enviada || 'falhou: ' + erroEnvio;
    est.ultima.ms = Date.now() - t0;
    try {
      store.gravar(ARQ, est);
    } catch (e) {
      // só o resumo do Diagnóstico
    }
  }

  // v8.27 (LC-1): "🎯 Value de X subiu de 1.000 para 1.200" (uma por mudança).
  if (alvosEnviar.length) {
    let alvosOk = 0;
    for (const x of alvosEnviar) {
      const subiu = x.para > x.de;
      const pct = ((x.para - x.de) / x.de) * 100;
      try {
        await enviar({
          titulo: '🎯 Value de ' + x.nome + (subiu ? ' subiu' : ' caiu') + ' de ' + analise.fmtNum(x.de) + ' para ' + analise.fmtNum(x.para),
          subtitulo: '',
          corpo: (subiu ? '+' : '−') + analise.fmtPct(Math.abs(pct)) + ' · item marcado como Alvo',
        }, 'anuncios', { item: String(x.id) });
        alvosOk++;
      } catch (e) {
        // não saiu: não conta no limite do dia e volta para a espera (DD-11)
        est.dia.n--;
        try {
          disparos.desfazerAlvo(store, x);
        } catch (e2) {
          // sem desfazer: só esta mudança fica sem aviso
        }
      }
    }
    est.ultima.enviada = (tem ? est.ultima.enviada + ' + ' : '') + alvosOk + ' aviso(s) de alvo';
    est.ultima.ms = Date.now() - t0;
    try {
      store.gravar(ARQ, est);
    } catch (e) {
      // só o resumo do Diagnóstico
    }
  }

  // v8.28 (LC-2): "🎯 Alvo num anúncio: X" / "Fecha com Seu A + B + 300 Robux · ganho 4%".
  if (anunciosAlvo.length) {
    let ok = 0;
    for (const x of anunciosAlvo) {
      let dou = (x.dou.length === 1 ? 'Seu ' : 'Seus ') + nomesLado(x.dou);
      if (x.robux > 0) dou += ' + ' + analise.fmtNum(x.robux) + ' Robux';
      try {
        await enviar({
          titulo: '🎯 Alvo num anúncio: ' + x.item.nome,
          subtitulo: '',
          corpo: 'Fecha com ' + dou + ' · ' + pctPov(x.pct, 'upgrade'),
        }, 'anuncios', { anuncio: String(x.ad[0]) });
        ok++;
      } catch (e) {
        // não saiu: não conta no limite do dia e o anúncio pode avisar de novo (DD-11)
        est.dia.n--;
        delete est.anuncios[x.ad[0]];
        delete est.avisados[chaveAlvo(x)];
      }
    }
    const antes = est.ultima.enviada === 'enviando' ? '' : est.ultima.enviada + ' + ';
    est.ultima.enviada = antes + ok + ' aviso(s) de alvo em anúncio';
    est.ultima.ms = Date.now() - t0;
    try {
      store.gravar(ARQ, est);
    } catch (e) {
      // só o resumo do Diagnóstico
    }
  }
  return est.ultima.resumo + ' · ' + est.ultima.enviada + ' · ' + est.ultima.ms + ' ms';
}

// Para o Diagnóstico do painel: o que aconteceu na última atualização do widget.
function ultimaVerificacao(store) {
  const u = ler(store).ultima;
  if (!u) return 'o widget ainda não verificou';
  return analise.fmtData(u.em) + ' · ' + u.resumo + ' · ' + u.enviada + ' · ' + u.ms + ' ms';
}

// Erro inesperado no widget: guarda só a mensagem para o Diagnóstico.
function registrarErro(store, e, agora) {
  const est = ler(store);
  est.ultima = { em: agora, ms: 0, resumo: 'erro: ' + ((e && e.message) || String(e)), enviada: 'nada enviado' };
  store.gravar(ARQ, est);
}

module.exports = { lerLigados, gravarLigados, verificar,ultimaVerificacao, registrarErro, emSilencio };
