// Avaliador de trade: aba "Avaliar trade" do painel.
// O cálculo roda dentro da página (sem requisições extras): este módulo prepara
// um catálogo enxuto e gera o HTML, o CSS e o JS da aba.
const a = require('analise');
const ajuda = require('ajuda');
// v6.12: a régua do OP (opFaixas) é a mesma da tela do item. v7.6: o Avaliar
// não mostra mais o OP, mas a função segue no <script> para os Anúncios.
const cartao = require('cartao');

// v6.2: as funções compartilhadas abaixo também rodam no Scriptable (notificações
// do widget). Na página elas usam as cópias injetadas de fmtNum/fmtPct/fmtPctSinal;
// aqui, estes apelidos (o texto das funções, usado no toString, não muda).
const fmtNum = a.fmtNum;
const fmtPct = a.fmtPct;
const fmtPctSinal = a.fmtPctSinal;
const fmtVar = a.fmtVar;

// Endereço falso usado pela página para pedir miniaturas ao Scriptable
// (interceptado em painel.js; nunca sai do iPhone).
const PONTE = 'https://trade-helper.invalid/';

function esc(s) {
  const mapa = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => mapa[c]);
}

function numero(x, padrao) {
  return typeof x === 'number' && isFinite(x) ? x : padrao;
}

// Variação em % com 1 casa; null quando não dá para comparar.
function pct1(antes, depois) {
  if (!(antes > 0) || !(depois >= 0)) return null;
  return Math.round(((depois - antes) / antes) * 1000) / 10;
}

// ---------- Funções compartilhadas pelas abas (também injetadas na página) ----------
// ATENÇÃO: são injetadas na página (toString), então não podem usar nada de fora
// delas, exceto as outras funções injetadas (fmtNum, fmtPct, fmtPctSinal e estas).
// P = parâmetros vindos do config.js.

// Value base (o que vale na troca): o value do Rolimon's; sem value, o RAP.
// Item com value ignora o próprio RAP.
function valorEfetivo(i) {
  return i.value != null ? i.value : i.rap;
}

// Item a partir do catálogo enxuto (formato de prepararDados).
function itemDoCatalogo(C, id) {
  var c = C[id];
  if (!c) return null;
  return {
    id: String(id), nome: c[0], sigla: c[1], rap: c[2] >= 0 ? c[2] : 0, value: c[3] > 0 ? c[3] : null,
    dem: c[4], tend: c[5], projected: !!(c[6] & 1), hyped: !!(c[6] & 2), rare: !!(c[6] & 4),
    rap24: c[7], val24: c[8], doInventario: false, hold: false, serial: null, foraRolimons: false,
  };
}

// Totais de um lado da troca. Quem RECEBE Robux brutos (recebe=true, ex.:
// Anúncios) fica só com a parte sem a taxa. v8.12.0: o Avaliar passa
// recebe=false no Recebo, porque lá você digita o que CHEGA (o número que a
// janela de trade do Roblox mostra, já sem a taxa).
function somarLado(itens, robuxBruto, recebe, P) {
  var robux = recebe ? Math.floor(robuxBruto * (1 - P.taxaRobux)) : robuxBruto;
  var t = { value: robux, rap: robux, robux: robux, qtd: itens.length };
  itens.forEach(function (i) {
    t.value += valorEfetivo(i);
    t.rap += i.rap;
  });
  return t;
}

// Do ponto de vista de quem dá "td" e recebe "tr".
// Mesmo número de itens, mas você põe Robux para levar itens MAIORES que os seus:
// é upgrade (os Robux fazem o papel dos itens a mais). Sem isto, o "1 item +
// Robux por 1" do Plano e dos Alvos caía na régua do 1 por 1 ("Não vale a pena").
function tipoTrocaLados(td, tr) {
  if (!td.qtd || !tr.qtd) return null;
  if (td.qtd === tr.qtd) return td.robux > 0 && tr.value - tr.robux > td.value - td.robux ? 'upgrade' : null;
  return tr.qtd < td.qtd ? 'upgrade' : 'downgrade';
}

// Demanda média de um lado, ponderada pelo valor de cada item (ignora itens sem dado).
function demandaMediaLado(itens) {
  var soma = 0;
  var peso = 0;
  itens.forEach(function (i) {
    if (i.dem >= 0) {
      var w = Math.max(valorEfetivo(i), 1);
      soma += i.dem * w;
      peso += w;
    }
  });
  return peso ? soma / peso : null;
}

// Veredito ("vale ou não a pena"): 5 níveis + "Cuidado".
// nivel: 0..4 (índice de NIVEIS), -1 = Cuidado, null = proposta incompleta.
// v7.6 (protótipo final, B3): os motivos viraram curtos, { r: rótulo, t: texto,
// c: cor do texto }, e só o Avaliar os mostra (no painel "Motivos" da barra).
// O ganho em value não entra (já está na barra) e o alerta forte também não
// (fica só na lista de alertas). Os Anúncios e as notificações usam só
// titulo, nivel, cor e forma, que não mudaram.
function calcularVeredito(dou, rec, td, tr, tipo, robuxRecebo, P) {
  var NIVEIS = [
    { titulo: 'Não vale de jeito nenhum', cor: 'neg' },
    { titulo: 'Não vale a pena', cor: 'neg' },
    { titulo: 'Troca justa', cor: 'warn' },
    { titulo: 'Vale a pena', cor: 'pos' },
    { titulo: 'Vale muito a pena', cor: 'pos' },
  ];
  function nomeDemanda(m) {
    return String(P.demandaCurta[Math.round(m)] || '?').toLowerCase();
  }
  var temDou = td.qtd || td.robux;
  var temRec = tr.qtd || tr.robux;
  if (!temDou && !temRec) return null;
  if (!temDou || !temRec) {
    return { titulo: 'Proposta incompleta', cor: 'sub', nivel: null, motivos: [{ r: '', t: 'Adicione itens (ou Robux) nos dois lados para avaliar.', c: '' }] };
  }
  function pctRegua(x) {
    return String(Math.abs(x)).replace('.', ',') + '%';
  }

  // 1. Nível pela diferença do value base (Robux como chegam), com a régua
  // da FORMA da trade (do seu ponto de vista): upgrade, downgrade ou sidegrade.
  // v7.6: a diferença em value fica só na barra; aqui vira só o nível.
  var dif = tr.value - td.value;
  var temBase = td.value > 0;
  var pct = temBase ? (dif / td.value) * 100 : dif > 0 ? 100 : 0;
  var regua = tipo === 'upgrade' ? P.reguaUp : tipo === 'downgrade' ? P.reguaDown : null;
  var n;
  if (regua) n = pct >= regua[3] ? 4 : pct >= regua[2] ? 3 : pct >= regua[1] ? 2 : pct >= regua[0] ? 1 : 0;
  else n = pct >= P.forte ? 4 : pct >= P.faixa ? 3 : pct > -P.faixa ? 2 : pct > -P.forte ? 1 : 0;
  var forma = tipo || (td.qtd && tr.qtd ? 'sidegrade' : null);

  // 1a. A régua da forma, curta: a partir de quanto vale a pena.
  var motivoForma = null;
  if (tipo === 'upgrade') motivoForma = { r: 'Upgrade', t: 'vale pagando até ' + pctRegua(regua[2]) + ' a mais', c: '' };
  else if (tipo === 'downgrade') motivoForma = { r: 'Downgrade', t: 'vale a partir de +' + pctRegua(regua[2]), c: '' };
  else if (forma === 'sidegrade') motivoForma = { r: 'Sidegrade', t: 'vale a partir de +' + pctRegua(P.faixa), c: '' };

  // 1b. RAP só como informação (não muda o veredito).
  var difRap = tr.rap - td.rap;
  var temBaseRap = td.rap > 0;
  var pctRap = temBaseRap ? (difRap / td.rap) * 100 : difRap > 0 ? 100 : 0;
  var difRapTxt = (difRap > 0 ? '+' : '') + fmtNum(difRap);
  var motivoRap;
  if (pctRap >= P.faixa) motivoRap = { r: 'RAP', t: 'você ganha ' + (temBaseRap ? fmtPct(pctRap) + ' (' + difRapTxt + ')' : difRapTxt), c: 'pos' };
  else if (pctRap <= -P.faixa) motivoRap = { r: 'RAP', t: 'você perde ' + (temBaseRap ? fmtPct(-pctRap) + ' (' + difRapTxt + ')' : difRapTxt), c: 'neg' };
  else motivoRap = { r: 'RAP', t: 'quase igual (' + difRapTxt + ')', c: '' };

  // 2. Demanda média dos dois lados.
  var mD = demandaMediaLado(dou);
  var mR = demandaMediaLado(rec);
  var motivoDem = null;
  if (mD != null && mR != null) {
    var dd = mR - mD;
    var rebaixou = false;
    if (dd <= -P.demRebaixa && n > 0) {
      n--;
      rebaixou = true;
    }
    if (Math.abs(dd) >= P.demMotivo) {
      var nR = nomeDemanda(mR);
      var nD = nomeDemanda(mD);
      var comp = nR !== nD ? nR + ' contra ' + nD : dd > 0 ? 'mais fácil revender' : 'mais difícil revender';
      motivoDem = dd > 0
        ? { r: 'Demanda maior', t: comp, c: 'pos' }
        : { r: 'Demanda menor', t: comp + (rebaixou ? ' (caiu um nível)' : ''), c: '' };
    }
  }

  // 2b. Você dá itens com demanda conhecida e a maior parte do value que recebe
  // é de itens sem dados de demanda: aviso e o veredito cai um nível.
  var motivoSemDem = null;
  var valorItensRec = tr.value - tr.robux;
  var valorSemDem = 0;
  rec.forEach(function (i) {
    if (!(i.dem >= 0)) valorSemDem += valorEfetivo(i);
  });
  if (mD != null && valorItensRec > 0 && valorSemDem / valorItensRec > P.semDadosFracao) {
    var caiu = n > 0;
    if (caiu) n--;
    motivoSemDem = { r: 'Sem dados de demanda', t: 'quase tudo o que você recebe' + (caiu ? ' (caiu um nível)' : ''), c: 'warn' };
  }

  // 3. Alertas fortes viram "Cuidado". O texto deles fica na lista de alertas
  // da página (montarAlertas); aqui só conta o tipo, para o rótulo do motivo.
  var tiposFortes = [];
  function addForte(tipoAlerta) {
    if (tiposFortes.indexOf(tipoAlerta) < 0) tiposFortes.push(tipoAlerta);
  }
  rec.forEach(function (i) {
    if (i.projected) addForte('de projected');
    if (i.dem === 0) addForte('de demanda');
    if (i.rap24 != null && i.rap24 >= P.alertaRap24) addForte('do RAP');
  });
  dou.forEach(function (i) {
    if (i.hold) addForte('de hold');
  });

  // 4. Motivos extras (Robux e simulação), no fim se couberem.
  var extras = [];
  if (robuxRecebo) extras.push({ r: 'Robux', t: 'conta o que chega (como o Roblox mostra, já sem a taxa)', c: '' });
  if (dou.some(function (i) { return !i.doInventario; })) extras.push({ r: 'Simulação', t: 'item do Dou fora do seu inventário', c: '' });

  var motivos = [];
  function add(m) {
    if (m) motivos.push(m);
  }
  if (tiposFortes.length) {
    var letra = n >= 3 ? 'W' : n === 2 ? 'F' : 'L';
    add({
      r: tiposFortes.length > 1 ? 'Sem os alertas' : 'Sem o alerta ' + tiposFortes[0],
      t: NIVEIS[n].titulo + ' · ' + letra,
      c: n >= 3 ? 'pos' : n <= 1 ? 'neg' : '',
    });
    add(motivoForma);
    add(motivoRap);
    add(motivoSemDem || motivoDem);
    return { titulo: 'Cuidado', cor: 'neg', nivel: -1, motivos: motivos.slice(0, 4), semDemanda: !!motivoSemDem, forma: forma };
  }
  // Até 4 motivos: forma, RAP, demanda (sem dados e média) e os extras que couberem.
  add(motivoForma);
  add(motivoRap);
  add(motivoSemDem);
  add(motivoDem);
  for (var k = 0; k < extras.length && motivos.length < 4; k++) motivos.push(extras[k]);
  return { titulo: NIVEIS[n].titulo, cor: NIVEIS[n].cor, nivel: n, motivos: motivos.slice(0, 4), semDemanda: !!motivoSemDem, forma: forma };
}

// Chave de cor/estilo do veredito (v4): pílula cheia para os extremos.
function corVeredito(v) {
  if (!v || v.nivel == null) return 'incompleta';
  return ['nenhum', 'neg', 'justa', 'pos', 'muito'][v.nivel] || 'cuidado';
}

// v6.2.1: título do veredito com a gíria dos traders: W (ganhou), F (justa),
// L (perdeu). "Cuidado" e "Proposta incompleta" ficam sem letra.
function tituloWFL(v) {
  if (!v) return '';
  var s = v.nivel == null || v.nivel < 0 ? '' : v.nivel >= 3 ? 'W' : v.nivel === 2 ? 'F' : 'L';
  return v.titulo + (s ? ' · ' + s : '');
}

function parametros(cfg) {
  // v7.6: a tendência saiu (só a linha antiga do item a usava).
  const demandaCurta = {};
  for (let k = -1; k <= 4; k++) demandaCurta[k] = a.demandaCurta(k);
  return {
    semDadosFracao: cfg.DEMANDA_SEM_DADOS_FRACAO,
    faixa: cfg.FAIXA_JUSTA_PCT,
    forte: cfg.VEREDITO_FORTE_PCT,
    reguaUp: cfg.VEREDITO_UPGRADE_PCT,
    reguaDown: cfg.VEREDITO_DOWNGRADE_PCT,
    demMotivo: cfg.DEMANDA_DIF_MOTIVO,
    demRebaixa: cfg.DEMANDA_DIF_REBAIXA,
    alertaRap24: cfg.ALERTA_RAP_24H_PCT,
    taxaRobux: cfg.TAXA_ROBUX,
    maxItens: cfg.MAX_ITENS_POR_LADO,
    maxBusca: cfg.BUSCA_MAX_RESULTADOS,
    demandaCurta,
    ponte: PONTE,
    // v6.12: OP do lado e demanda estimada pelas vendas na linha do item.
    // v7.6: o Avaliar não mostra mais o OP; estes dois ficam para os Anúncios.
    opRegua: cartao.reguaOp(),
    demVendas: cfg.CARTAO_DEMANDA_VENDAS,
    esperaLinhas: cfg.CARTAO_LINHA_ESPERA_MS,
    // v7.9: a régua de giro do Rafael (30/11) pinta as vendas/dia aqui também.
    giro: cartao.parametrosGiro(cfg),
  };
}

// ---------- Dados para a página ----------
// catalogo: items do Rolimon's; itens: inventário já montado (analise.montarItens);
// base: retrato do catálogo de ~24h atrás (ou null); miniaturas: { assetId: url }.
// v6.12: linhas = { assetId: cartao.linha } do que está guardado (vendas/dia).
// v8.27: trades salvas "De olho" (dados/salvas.json). Confere o que veio da
// página (ou do arquivo) e devolve só entradas válidas, no máximo 20, cada
// lado com 1 a MAX_ITENS_POR_LADO itens.
const MAX_SALVAS = 20;
function limparSalvas(lista, maxItens) {
  if (!Array.isArray(lista)) return [];
  const max = maxItens > 0 ? maxItens : 8;
  const ehId = (x) => /^\d{1,20}$/.test(String(x));
  const ehUaid = (x) => /^[\w-]{1,40}$/.test(String(x));
  const lado = (arr, comU) => {
    if (!Array.isArray(arr)) return [];
    const out = [];
    for (const e of arr) {
      if (!e || out.length >= max) continue;
      if (comU && e.u != null && ehUaid(e.u)) out.push({ u: String(e.u), id: ehId(e.id) ? String(e.id) : '' });
      else if (ehId(e.id)) out.push({ id: String(e.id) });
    }
    return out;
  };
  const inteiro = (v) => {
    const n = Math.floor(Number(v));
    return isFinite(n) && n > 0 ? n : 0;
  };
  const out = [];
  for (const s of lista) {
    if (!s || out.length >= MAX_SALVAS) continue;
    const dou = lado(s.dou, true);
    const recebo = lado(s.recebo, false);
    if (!dou.length || !recebo.length) continue;
    out.push({
      dou,
      recebo,
      robuxDou: inteiro(s.robuxDou),
      robuxRecebo: inteiro(s.robuxRecebo),
      pct: typeof s.pct === 'number' && isFinite(s.pct) ? Math.round(s.pct * 10) / 10 : null,
      nivel: typeof s.nivel === 'number' && isFinite(s.nivel) ? s.nivel : null,
      titulo: String(s.titulo || '').slice(0, 40),
      em: inteiro(s.em),
    });
  }
  return out;
}

function prepararDados(catalogo, itens, base, miniaturas, linhas, salvas) {
  const C = {};
  const b24 = base ? base.itens : null;
  for (const id of Object.keys(catalogo)) {
    const r = catalogo[id];
    if (!Array.isArray(r)) continue;
    const rap = numero(r[2], -1);
    const value = numero(r[3], -1);
    const flags = (r[7] === 1 ? 1 : 0) | (r[8] === 1 ? 2 : 0) | (r[9] === 1 ? 4 : 0);
    const b = b24 && b24[id];
    // [nome, sigla, rap, value, demanda, tendência, flags, rap 24h %, value 24h %]
    C[id] = [
      String(r[0] || ''),
      String(r[1] || ''),
      rap,
      value,
      numero(r[5], -1),
      numero(r[6], -1),
      flags,
      b ? pct1(b[0], rap) : null,
      b && value > 0 ? pct1(b[1], value) : null,
    ];
  }
  return { catalogo: C, inventario: inventarioCompacto(itens), miniaturas: miniaturas || {}, linhas: linhas || {}, salvas: salvas || [] };
}

// [uaid, assetId, serial, hold, nome, rap] (nome e rap servem para itens fora do Rolimon's).
function inventarioCompacto(itens) {
  return itens.map((i) => [i.uaid, String(i.assetId), i.serial || null, i.hold ? 1 : 0, i.nome, i.rap]);
}

// JSON seguro para colocar dentro de <script>.
function serializar(dados) {
  return JSON.stringify(dados)
    .replace(/</g, '\\u003c')
    .split(String.fromCharCode(0x2028)).join('\\u2028')
    .split(String.fromCharCode(0x2029)).join('\\u2029');
}

// ---------- HTML ----------
// Um lado da proposta: título com o total (value base), itens e botões.
// v7.6 (protótipo final, A2): Dou em cima e Recebo embaixo. O título tem o total
// sempre (com 1 item também); cada item é uma linha da largura toda dentro de
// um .grupo (cada tema pinta como pinta os cartões); "+ Adicionar" e o campo de
// Robux ficam lado a lado, numa linha só, embaixo do lado.
// v7.9 (AV-3): no Recebo, o campo de Robux dizia a taxa. v8.12.0: "Robux que chega".
// v8.30 (protótipo "Mosaico", mosaico-avaliar.html): os dois lados viram duas
// colunas do mesmo mosaico. Topo de cada coluna = bloco do total (value grande
// e o RAP total embaixo); depois os itens (blocos com foto), "+ Adicionar" e o
// campo de Robux (com valor, vira a moeda lilás).
function bloco(lado, titulo, rotuloRobux) {
  return (
    '<div class="av-lado av-' + lado + '">' +
    '<div class="av-tot"><small>' + titulo + '</small><b class="av-tn" id="tot-' + lado + '">—</b>' +
    '<span class="av-trap oculto" id="trap-' + lado + '">RAP <b id="rapt-' + lado + '">0</b></span></div>' +
    '<div class="av-itens" id="av-' + lado + '"></div>' +
    '<button type="button" class="av-add" id="add-' + lado + '">+ Adicionar</button>' +
    '<label class="av-rb" id="rbl-' + lado + '">' + cartao.RBX +
    '<input class="av-rbx" id="rb-' + lado + '" type="number" inputmode="numeric" min="0" step="1" aria-label="' + (rotuloRobux || 'Robux') + '" placeholder="Robux">' +
    (rotuloRobux ? '<small>que<br>chega</small>' : '') + '</label>' +
    '</div>'
  );
}

// Seção da aba. A data base das 24h fica só no Diagnóstico.
// v7.6 (protótipo final, A2 + B3 + C1 + E2 + F2): saem o cartão dos motivos e
// alertas e a comparação linha a linha. Embaixo do Recebo, a linha fina do RAP
// total. A barra do veredito, presa embaixo, vira um botão: "Motivos ▴" abre
// um painel logo acima dela com os motivos curtos e, depois de uma linha fina,
// os alertas. O painel começa fechado e não fica salvo.
function secao(cfg, baseData, erro) {
  if (erro) {
    return '<div id="aba-avaliar" class="aba oculto"><p class="aviso" data-erro="' + esc(erro) + '">Não consegui montar o Avaliar. Feche e abra o app de novo; se repetir, copie o Diagnóstico no menu Mais.</p></div>';
  }
  return (
    '<div id="aba-avaliar" class="aba oculto">' +
    // v8.27 (protótipo S2): faixa "De olho" no topo, só com trades salvas.
    '<div class="av-olho oculto" id="av-olho"><div class="av-olho-cab"><h3>De olho</h3><small id="av-olho-n"></small></div>' +
    '<div class="av-olho-lista" id="av-olho-lista"></div></div>' +
    // v8.12.0: no Recebo digita o que chega (o número que o Roblox mostra).
    '<div class="av-trade"><span class="av-seta" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M4 12h15M13 5.5l6.5 6.5-6.5 6.5"/></svg></span>' +
    bloco('dou', 'Dou') + bloco('recebo', 'Recebo', 'Robux que chega') + '</div>' +
    // LC-3: contraproposta (o que falta para "Vale a pena"), só quando não vale.
    '<div class="av-ct oculto" id="av-ct"><b>Para valer a pena</b><div class="av-ct-l" id="av-ct-l"></div></div>' +
    // v5.4: atalho para a régua do veredito na tela de Ajuda.
    '<div class="av-pe">' + ajuda.link('aj-regua', 'Como o veredito funciona?') +
    '<button class="av-limpar" id="av-limpar">Limpar proposta</button></div>' +
    '<div class="av-fixo" id="av-veredito" data-cor="vazio">' +
    // v7.9 (AV-1): depois do ✕ da linha, uma faixa com "Desfazer" por 6 s.
    '<div class="av-desf oculto" id="av-desf" role="status"><span id="av-desf-t"></span>' +
    '<button type="button" id="av-desf-b">Desfazer</button></div>' +
    '<div class="av-painel oculto" id="av-painel">' +
    '<ul class="av-mot" id="av-ver-motivos"></ul>' +
    '<ul class="av-alertas oculto" id="av-alertas"></ul>' +
    '</div>' +
    // v8.27: "☆ Salvar" ao lado da barra (botão irmão: botão dentro de botão não vale).
    '<div class="av-linha"><button type="button" class="av-barra" id="av-barra" aria-expanded="false">' +
    '<b id="av-ver-pct" class="oculto"></b><span class="s"><span class="selo oculto" id="av-ver-titulo"></span>' +
    '<small id="av-ver-sub">Adicione itens nos dois lados para ver o veredito</small></span>' +
    '<span class="av-mbt oculto" id="av-mbt"><em class="av-na oculto" id="av-na"></em><span class="tx">Motivos</span> <i>▴</i></span></button>' +
    '<button type="button" class="av-salvar oculto" id="av-salvar" aria-pressed="false"><i aria-hidden="true">☆</i>Salvar</button></div>' +
    '</div>' +
    '</div>'
  );
}

// Folhas (busca e menu do item) ficam fora da aba, no fim do <body>.
function folhas() {
  return (
    '<div id="fb-fundo" class="fundo oculto"></div>' +
    '<div id="fb-folha" class="folha-busca oculto">' +
    '<div class="fb-topo"><b id="fb-titulo">Adicionar</b><button id="fb-fechar" aria-label="Fechar">✕</button></div>' +
    '<div class="seg" id="fb-seg"><button data-f="inv" class="on">Meu inventário</button><button data-f="cat">Catálogo</button></div>' +
    '<input id="fb-q" type="search" placeholder="Nome ou sigla" autocomplete="off">' +
    // v7.9 (AV-2): RAP primeiro, como no resto do app; sempre começa em Por RAP.
    '<div class="seg mini" id="fb-ordem"><button data-o="rap" class="on">Por RAP</button><button data-o="value">Por value</button></div>' +
    '<p class="fb-info" id="fb-info"></p>' +
    '<div class="fb-lista" id="fb-lista"></div>' +
    '</div>'
    // v6.10: o menu do item da proposta virou a tela do item (cartao.js).
  );
}

function css() {
  return `
.veredito{-webkit-backdrop-filter:var(--vidro);backdrop-filter:var(--vidro)}
/* v8.30 (protótipo "Mosaico", mosaico-avaliar.html): Dou | Recebo lado a lado
   num mosaico só (mesmo desenho da aba Plano). As colunas têm a mesma altura:
   os blocos dos itens esticam (o lado com menos itens fica com a foto maior). */
#aba-avaliar{gap:12px}
.av-tn,.av-trap b,.av-tile .n b,.av-rb .av-rbx,#av-ver-pct,.av-sv b{font-family:var(--f-grifo,inherit);font-stretch:112%;font-weight:800;letter-spacing:-.01em;font-variant-numeric:tabular-nums}
.av-trade{position:relative;display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:8px;padding:7px;border-radius:22px;background:var(--card);border:1px solid var(--borda)}
.av-seta{position:absolute;z-index:2;left:50%;top:50%;transform:translate(-50%,-50%);display:grid;place-items:center;width:30px;height:30px;box-sizing:border-box;border-radius:50%;background:var(--bg);border:2.5px solid var(--pos);color:var(--pos);pointer-events:none}
.av-seta svg{width:15px;height:15px;fill:none;stroke:currentColor;stroke-width:3.4;stroke-linecap:round;stroke-linejoin:round}
.av-lado{display:flex;flex-direction:column;gap:6px;min-width:0}
.av-tot{display:flex;flex-direction:column;min-width:0;padding:9px 12px 10px;border-radius:14px;background:var(--card2)}
.av-tot small{font-size:var(--fs-1);font-weight:700;color:var(--sub)}
.av-tn{display:block;margin-top:2px;font-size:26px;line-height:1.05;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.av-trap{margin-top:3px;font-size:12px;font-weight:700;color:var(--sub);white-space:nowrap}
.av-trap b{color:var(--rap)}
.av-itens{flex:1;display:flex;flex-direction:column;gap:6px;min-width:0}
.av-tile{position:relative;flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;box-sizing:border-box;width:100%;min-width:0;margin:0;padding:10px 8px 9px;border:0;border-radius:14px;background:linear-gradient(rgba(255,255,255,.04),rgba(255,255,255,.04)),var(--card2);color:inherit;font:inherit;text-align:center;-webkit-tap-highlight-color:transparent}
.av-dou .av-tile{background:var(--card2)}
.av-tile:active{opacity:.8}
.av-tile:focus-visible{outline:2px solid var(--fg);outline-offset:2px}
.av-tile .thumb{flex:none;width:64px;height:64px;margin-bottom:4px;object-fit:contain}
.av-itens[data-n="1"] .av-tile .thumb{width:120px;height:120px}
.av-itens[data-n="2"] .av-tile .thumb{width:72px;height:72px}
.av-tile .nm{max-width:100%;font-size:13px;font-weight:700;line-height:1.2;overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow-wrap:anywhere}
.av-tile .mt{max-width:100%;font-size:11px;font-weight:700;line-height:1.3;color:var(--sub)}
.av-tile .n{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:4px;width:100%;margin-top:6px}
.av-tile .n>span{display:flex;flex-direction:column;min-width:0;padding:5px 4px;border-radius:9px;background:rgba(255,255,255,.05)}
.av-tile .n i{font-style:normal;font-size:10px;font-weight:700;color:var(--sub)}
.av-tile .n b{font-size:14px;line-height:1.15;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.av-tile .n b.r{color:var(--rap)}
.av-tile .n b.sem{color:var(--sub)}
/* v7.9 (AV-1): ✕ no canto do bloco tira o item; o resto do bloco abre a tela do item. */
.av-tile .av-x{position:absolute;top:0;right:0;display:grid;place-items:center;width:44px;height:44px;margin:0;padding:0;border:0;border-radius:50%;background:none;color:var(--sub);font:inherit;font-size:14px;font-weight:800;line-height:1;-webkit-tap-highlight-color:transparent}
.av-tile .av-x:active{background:var(--card);color:var(--fg)}
.av-desf{display:flex;align-items:center;gap:10px;margin:0 0 8px;padding:10px 14px;border-radius:999px;background:var(--card2);border:1px solid var(--borda);box-shadow:var(--sombra);font-size:13.5px;font-weight:600;color:var(--fg)}
.av-desf span{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.av-desf button{flex:none;min-height:44px;margin:-10px 0;padding:0 4px;border:0;background:none;color:var(--acc-t);font:inherit;font-size:13.5px;font-weight:800}
.av-add{min-height:44px;margin:0;padding:0 4px;border-radius:14px;border:1.5px dashed var(--borda);background:none;box-shadow:none;color:var(--fg);font:inherit;font-size:14px;font-weight:800;text-align:center;-webkit-tap-highlight-color:transparent}
.av-add:disabled{display:none}
/* Campo de Robux: vazio = contorno; com valor = moeda lilás. */
.av-rb{display:flex;align-items:center;gap:6px;box-sizing:border-box;min-width:0;min-height:44px;padding:0 10px;border-radius:14px;border:1px solid var(--borda);background:var(--bg);color:var(--sub)}
.av-rb .rbx{flex:none;width:18px;height:18px;fill:currentColor}
.av-rb .av-rbx{flex:1;width:100%;min-width:0;min-height:42px;margin:0;padding:0;border:0;border-radius:0;background:none;box-shadow:none;color:var(--fg);font-size:17px;-webkit-appearance:none;outline:0}
.av-rb .av-rbx::placeholder{color:var(--sub);font-family:inherit;font-size:14px;font-weight:700;font-stretch:normal}
.av-rb small{flex:none;font-size:10.5px;font-weight:700;line-height:1.15;text-align:right;color:inherit;opacity:.75}
.av-rb:focus-within{border-color:var(--fg)}
.av-rb.cheio{background:var(--hold);border-color:var(--hold);color:var(--on-hold,var(--on-status))}
.av-rb.cheio .av-rbx{color:var(--on-hold,var(--on-status))}
/* Milhões: número menor para caber inteiro no bloco. */
.av-tn.av-gr{font-size:20px;line-height:1.35}
.av-tile .n b.av-gr{font-size:11.5px;line-height:1.4}
/* Contraproposta: cada botão já faz a mudança; sobrou 1 na linha, ele estica. */
.av-ct{display:flex;flex-direction:column;gap:8px;padding:12px;border-radius:18px;background:var(--card);border:1px solid var(--borda)}
.av-ct>b{padding:0 2px;font-size:14px;font-weight:800}
.av-ct-l{display:flex;flex-wrap:wrap;gap:8px}
.av-ct button{flex:1 1 140px;min-width:0;min-height:52px;margin:0;padding:7px 12px;border:0;border-radius:14px;background:var(--card2);box-shadow:none;color:var(--fg);font:inherit;text-align:left;-webkit-tap-highlight-color:transparent}
.av-ct button:active{opacity:.8}
.av-ct button:focus-visible{outline:2px solid var(--fg);outline-offset:2px}
.av-ct small{display:block;font-size:11.5px;font-weight:700;color:var(--sub)}
.av-ct button b{display:block;font-size:16px;font-weight:800;line-height:1.25;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.av-ct .rbx{width:15px;height:15px;margin-right:3px;vertical-align:-2px}
.av-pe{display:flex;align-items:center;justify-content:space-between;gap:12px}
.av-limpar{width:auto;min-height:44px;padding:0 4px;background:none;border:0;box-shadow:none;font-size:var(--fs-2);font-weight:800;color:var(--neg)}
.av-vazio{flex:1;display:flex;align-items:center;justify-content:center;margin:0;min-height:96px;padding:14px 8px;border-radius:14px;background:var(--card2);font-size:13px;line-height:1.35;text-align:center;color:var(--sub)}
/* v7.6 (B3 + C1 + E2): a barra do veredito, presa embaixo acima da navegação,
   é um botão; "Motivos ▴" abre o painel logo acima dela (motivos curtos, linha
   fina e alertas). Tudo some com o teclado aberto. */
/* v8.30 (Mosaico): o veredito é um bloco cheio na cor dele (verde = ganho,
   rosa = perde), com o "☆ Salvar" em bloco ao lado; o painel dos Motivos é um
   cartão logo acima. */
.av-fixo{position:fixed;left:0;right:0;bottom:calc(var(--barra-h,68px) + max(8px,env(safe-area-inset-bottom)));z-index:19;padding:0 max(12px,env(safe-area-inset-right)) 0 max(12px,env(safe-area-inset-left));--vb:var(--card);--vt:var(--fg)}
.av-fixo[data-cor=muito],.av-fixo[data-cor=pos]{--vb:var(--pos);--vt:var(--on-status)}
.av-fixo[data-cor=neg],.av-fixo[data-cor=nenhum]{--vb:var(--neg);--vt:var(--on-status)}
.av-fixo[data-cor=cuidado]{--vb:var(--warn);--vt:var(--on-status)}
.av-fixo[data-cor=justa]{--vb:var(--card2);--vt:var(--fg)}
.av-painel{display:flex;flex-direction:column;gap:10px;max-height:52vh;overflow-y:auto;-webkit-overflow-scrolling:touch;margin:0 0 8px;padding:12px 14px;border-radius:18px;background:var(--folha);border:1px solid var(--borda);box-shadow:0 -10px 24px rgba(0,0,0,.25)}
.av-mot,.av-alertas{margin:0;padding:0;list-style:none;display:flex;flex-direction:column;gap:7px;font-size:13.5px;line-height:1.35}
.av-mot li,.av-alertas li{display:flex;gap:8px}
.av-mot li:before{content:"";flex:none;width:7px;height:7px;margin-top:6px;border-radius:50%;background:var(--c)}
.av-mot b{font-weight:700}
.av-alertas{padding-top:8px;border-top:1px solid var(--borda)}
.av-alertas .marca{flex:none;width:20px;height:20px;font-size:11px}
.av-linha{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:8px}
.av-barra{display:flex;align-items:center;gap:8px;box-sizing:border-box;min-width:0;min-height:64px;margin:0;padding:8px 12px;border:1px solid var(--borda);border-radius:18px;background:var(--vb);box-shadow:0 6px 20px rgba(0,0,0,.35);color:var(--vt);font:inherit;text-align:left;-webkit-tap-highlight-color:transparent}
.av-fixo:not([data-cor=vazio]):not([data-cor=justa]) .av-barra{border-color:var(--vb)}
#av-ver-pct{flex:none;padding:0;border-radius:0;background:none;color:inherit;font-size:26px;line-height:1.05;white-space:nowrap}
.av-barra .s{flex:1;display:flex;flex-direction:column;align-items:flex-start;gap:2px;min-width:0}
#av-ver-titulo{box-sizing:border-box;max-width:100%;padding:0;border-radius:0;background:none;color:inherit;font-size:14px;font-weight:900;line-height:1.15}
.av-barra small{max-width:100%;font-size:11.5px;font-weight:700;line-height:1.2;color:inherit;opacity:.75}
.av-fixo[data-cor=vazio] .av-barra small{opacity:1;color:var(--sub);white-space:normal}
.av-fixo.com-salvar .av-mbt .tx{display:none}
.av-salvar{flex:none;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;box-sizing:border-box;min-width:64px;min-height:64px;margin:0;padding:0 8px;border-radius:18px;border:1px solid var(--borda);background:var(--card2);box-shadow:0 6px 20px rgba(0,0,0,.35);color:var(--fg);font:inherit;font-size:12px;font-weight:800;white-space:nowrap;-webkit-tap-highlight-color:transparent}
.av-salvar i{font-style:normal;font-size:20px;line-height:1}
.av-salvar[aria-pressed=true]{background:var(--fg);border-color:var(--fg);color:var(--bg)}
.av-salvar:active,.av-barra:active{opacity:.85}
/* v8.27 (protótipo S2): faixa "De olho" no topo; cartões pequenos em rolagem
   horizontal, peça igual às outras (borda + degrau), vão de 12px. */
.av-olho{display:flex;flex-direction:column;gap:8px;min-width:0}
.av-olho-cab{display:flex;align-items:baseline;gap:8px;padding:0 2px}
.av-olho-cab h3{margin:0;font-size:var(--fs-2);font-weight:700}
.av-olho-cab small{font-size:var(--fs-1);color:var(--sub)}
.av-olho-lista{display:flex;gap:8px;overflow-x:auto;-webkit-overflow-scrolling:touch;scroll-snap-type:x proximity;scroll-padding:0 16px;margin:0 -16px;padding:0 16px 2px;scrollbar-width:none}
.av-olho-lista::-webkit-scrollbar{display:none}
.av-sv{flex:0 0 auto;scroll-snap-align:start;box-sizing:border-box;display:flex;flex-direction:column;align-items:flex-start;gap:6px;min-width:128px;min-height:44px;margin:0;padding:10px 12px;border-radius:16px;border:1px solid var(--borda);background:var(--card);color:var(--fg);font:inherit;text-align:left;box-shadow:none;-webkit-tap-highlight-color:transparent}
.av-sv:active{background:var(--card2)}
.av-sv.on{border-color:var(--fg)}
.av-sv-it{display:flex;align-items:center;gap:3px}
.av-sv .thumb{flex:none;width:28px;height:28px;border-radius:6px;background:var(--card2);object-fit:contain}
.av-sv img.thumb{background:none}
.av-sv-seta{padding:0 3px;font-size:var(--fs-1);color:var(--sub)}
.av-sv-mais{padding-left:2px;font-size:var(--fs-1);font-weight:700;color:var(--sub)}
.av-sv b{font-size:20px;line-height:1.1;white-space:nowrap}
.av-sv b.sobe{color:var(--pos)}
.av-sv b.desce{color:var(--neg)}
.av-sv b.saiu{font-family:inherit;font-stretch:normal;font-size:var(--fs-2);color:var(--warn)}
.av-sv small{font-size:var(--fs-1);font-weight:600;color:var(--sub);white-space:nowrap}
.av-sv:focus-visible,.av-salvar:focus-visible{outline:2px solid var(--fg);outline-offset:2px}
.av-mbt{margin-left:auto;flex:none;display:flex;align-items:center;gap:5px;font-size:13px;font-weight:700;color:inherit}
.av-na{display:grid;place-items:center;min-width:22px;height:22px;box-sizing:border-box;padding:0 5px;border-radius:999px;background:var(--vt);color:var(--vb);font-style:normal;font-size:12px;font-weight:900}
.av-na.oculto{display:none}
.av-mbt i{font-style:normal;display:inline-block;transition:transform .2s}
.av-fixo.aberto .av-mbt i{transform:rotate(180deg)}
@media (prefers-reduced-motion: reduce){.av-mbt i{transition:none}}
[data-cor=vazio]{--c:var(--sub)}
body[data-aba=avaliar]{padding-bottom:calc(172px + env(safe-area-inset-bottom))}
body.digitando .barra,body.digitando .av-fixo{display:none}

[data-cor]{--c:var(--sub);--sf:var(--card2);--cf:var(--fg)}
[data-cor=muito]{--c:var(--pos);--sf:var(--pos);--cf:var(--on-status)}
[data-cor=pos]{--c:var(--pos);--sf:var(--pos-bg);--cf:var(--pos)}
[data-cor=justa]{--c:var(--acc-t);--sf:var(--card2);--cf:var(--acc-t)}
[data-cor=cuidado]{--c:var(--warn);--sf:var(--warn-bg);--cf:var(--warn)}
[data-cor=neg]{--c:var(--neg);--sf:var(--neg-bg);--cf:var(--neg)}
[data-cor=nenhum]{--c:var(--neg);--sf:var(--neg);--cf:var(--on-status)}
.selo{display:inline-block;padding:7px 14px;border-radius:999px;background:var(--sf);color:var(--cf);font-size:15px;font-weight:700}
.veredito{padding:22px 18px 18px;border-radius:20px;background:var(--card);box-shadow:var(--sombra);text-align:center}
.ver-pct{margin:14px 0 4px;font-size:52px;font-weight:700;line-height:1;letter-spacing:-.02em;color:var(--c)}
.ver-sub{font-size:15px;color:var(--sub)}
.ver-pct:empty,.ver-sub:empty{display:none}
.motivos{margin:18px 0 12px;padding:0;list-style:none;text-align:left;border-top:1px solid var(--borda)}
.motivos li{padding:11px 0;border-bottom:1px solid var(--borda);font-size:15px}

.folha-busca{position:fixed;left:0;right:0;bottom:0;top:max(44px,calc(env(safe-area-inset-top) + 28px));background:var(--bg);border-radius:18px 18px 0 0;display:flex;flex-direction:column;gap:10px;padding:14px 16px 0;box-shadow:0 -6px 24px rgba(0,0,0,.25)}
.fb-topo{display:flex;justify-content:space-between;align-items:center}
.fb-topo b{font-size:19px;font-weight:700}
.fb-topo button{font:inherit;font-size:16px;font-weight:600;color:var(--acc-t);background:none;border:0;min-width:44px;min-height:44px;padding:4px 0}
.fb-info{color:var(--sub);font-size:14px;margin:0}
.fb-info:empty{display:none}
.fb-info{padding:24px 8px;text-align:center;font-size:var(--fs-2)}
.fb-info.fb-dica{padding:0 4px;text-align:left}
.fb-lista:empty{background:none}
.fb-lista{flex:1;overflow-y:auto;-webkit-overflow-scrolling:touch;border-radius:16px 16px 0 0;background:var(--card);padding-bottom:max(16px,env(safe-area-inset-bottom))}
.fb-item{display:flex;align-items:center;gap:12px;width:100%;padding:11px 14px;border:0;border-bottom:1px solid var(--borda);background:none;color:var(--fg);font:inherit;font-size:15px;text-align:left;-webkit-tap-highlight-color:transparent}
.fb-item:active{background:var(--card2)}
.fb-item .nome{font-size:14px;font-weight:700}
.fb-item .thumb{width:34px;height:34px;border-radius:8px}
.fb-txt{flex:1;min-width:0;display:flex;flex-direction:column;gap:2px}
.fb-num{display:flex;flex-direction:column;align-items:flex-end;gap:3px;min-width:52px;font-size:15px;font-weight:800;white-space:nowrap}
.fb-num .sem{color:var(--sub)}
.fb-rot{font-size:var(--fs-1);font-weight:500;color:var(--sub)}
.folha .remover{color:var(--neg)}
`;
}

// ---------- Código que roda DENTRO da página ----------
// Recebe D (dados) e P (parâmetros). Usa fmtNum, fmtPct, fmtPctSinal e as
// funções compartilhadas, que são injetadas antes dela no <script>.
function paginaAvaliador(D, P) {
  var C = D.catalogo;
  var qtdCatalogo = Object.keys(C).length;
  var THUMBS = D.miniaturas || {};
  var INV = {};
  var ordemInv = [];
  D.inventario.forEach(function (x) {
    INV[x[0]] = x;
    ordemInv.push(x[0]);
  });

  var NOMES_LADO = { dou: 'Dou', recebo: 'Recebo' };
  var proposta = { dou: [], recebo: [], robuxDou: 0, robuxRecebo: 0 };
  var avisosCarga = [];
  var ponte = { pedidos: 0, respostas: 0, ultimoErro: null, tentados: {} };
  var salvaOk = false;

  function $(id) {
    return document.getElementById(id);
  }
  function esc(s) {
    var mapa = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return mapa[c];
    });
  }
  function inteiro(v) {
    var n = Math.floor(Number(v));
    return isFinite(n) && n > 0 ? n : 0;
  }

  // ---------- Itens ----------
  function deCatalogo(id) {
    return itemDoCatalogo(C, id);
  }
  function deInventario(uaid) {
    var x = INV[uaid];
    if (!x) return null;
    var i = deCatalogo(x[1]);
    if (!i) {
      i = {
        id: x[1], nome: x[4], sigla: '', rap: x[5] || 0, value: null, dem: -1, tend: -1,
        projected: false, hyped: false, rare: false, rap24: null, val24: null, foraRolimons: true,
      };
    } else if (!(C[x[1]][2] >= 0)) {
      i.rap = x[5] || 0;
    }
    i.uaid = uaid;
    i.doInventario = true;
    i.hold = !!x[3];
    i.serial = x[2];
    return i;
  }
  function resolver(e) {
    return e.u ? deInventario(e.u) : deCatalogo(e.id);
  }

  // ---------- Proposta salva ----------
  function salvar() {
    try {
      localStorage.setItem('proposta', JSON.stringify(proposta));
      salvaOk = true;
    } catch (e) {
      salvaOk = false;
    }
  }
  function carregar() {
    var s = null;
    try {
      s = JSON.parse(localStorage.getItem('proposta') || 'null');
    } catch (e) {}
    if (!s) return;
    ['dou', 'recebo'].forEach(function (lado) {
      (s[lado] || []).forEach(function (e) {
        if (!e || proposta[lado].length >= P.maxItens) return;
        var ent = e.u ? { u: String(e.u) } : { id: String(e.id) };
        if (resolver(ent)) proposta[lado].push(ent);
        else if (e.u) avisosCarga.push('Um item seu que estava na proposta não está mais no inventário e foi removido.');
        else avisosCarga.push('Um item da proposta não foi encontrado no catálogo e foi removido.');
      });
    });
    proposta.robuxDou = inteiro(s.robuxDou);
    proposta.robuxRecebo = inteiro(s.robuxRecebo);
  }

  // ---------- v8.27 (protótipo S2): trades salvas "De olho" ----------
  // Cada salva: { dou: [{u,id}|{id}], recebo: [{id}], robuxDou, robuxRecebo,
  // pct, nivel, titulo, em }. Vêm de dados/salvas.json (D.salvas) e voltam
  // para o arquivo pela ponte 'salvas' a cada mudança (o localStorage do
  // WebView não sobrevive entre aberturas). A mais nova fica primeiro.
  var SALVAS = Array.isArray(D.salvas) ? D.salvas : [];
  var MAX_SALVAS = 20;
  // Trade salva carregada pela faixa: enquanto a proposta não mudar, o botão
  // mostra "★ Salva" mesmo que um item dela tenha saído do inventário.
  var origem = null;
  function chaveEnt(e) {
    return e.u ? 'u' + e.u : 'i' + e.id;
  }
  function chaveTrade(t) {
    return (t.dou || []).map(chaveEnt).sort().join(',') + '|' + (t.recebo || []).map(chaveEnt).sort().join(',') +
      '|' + inteiro(t.robuxDou) + '|' + inteiro(t.robuxRecebo);
  }
  function indiceSalva() {
    var k = chaveTrade(proposta);
    var j;
    for (j = 0; j < SALVAS.length; j++) if (chaveTrade(SALVAS[j]) === k) return j;
    if (origem && origem.chave === k) {
      for (j = 0; j < SALVAS.length; j++) if (SALVAS[j].em === origem.em) return j;
    }
    return -1;
  }
  // Mesma % da barra do veredito: diferença do value base sobre o que você dá.
  function pctTrade(td, tr) {
    return td.value > 0 ? ((tr.value - td.value) / td.value) * 100 : null;
  }
  // Ganho de AGORA (value/RAP de hoje, mesma conta do veredito).
  // saiu = item do Dou que já não está no inventário; falta = item fora do catálogo.
  function avaliarSalva(s) {
    var dou = [];
    var rec = [];
    var r = { saiu: false, falta: false, pct: null, v: null };
    (s.dou || []).forEach(function (e) {
      var i = resolver(e);
      if (i) dou.push(i);
      else if (e.u) r.saiu = true;
      else r.falta = true;
    });
    (s.recebo || []).forEach(function (e) {
      var i = resolver(e);
      if (i) rec.push(i);
      else r.falta = true;
    });
    if (r.saiu || r.falta || !dou.length || !rec.length) return r;
    var td = somarLado(dou, inteiro(s.robuxDou), false, P);
    var tr = somarLado(rec, inteiro(s.robuxRecebo), false, P);
    r.v = calcularVeredito(dou, rec, td, tr, tipoTrocaLados(td, tr), inteiro(s.robuxRecebo), P);
    r.pct = pctTrade(td, tr);
    return r;
  }
  function idEnt(e) {
    return e.u && INV[e.u] ? INV[e.u][1] : e.id;
  }
  function idsSalvas() {
    var ids = [];
    SALVAS.forEach(function (s) {
      (s.dou || []).concat(s.recebo || []).forEach(function (e) {
        var id = idEnt(e);
        if (id) ids.push(String(id));
      });
    });
    return ids;
  }
  function fotosLado(lista) {
    var h = lista.slice(0, 3).map(function (e) { return miniatura(idEnt(e)); }).join('');
    return h + (lista.length > 3 ? '<span class="av-sv-mais">+' + (lista.length - 3) + '</span>' : '');
  }
  function cartaoSalva(s, j, atual) {
    var r = avaliarSalva(s);
    var era = typeof s.pct === 'number' ? fmtPctSinal(s.pct) : '—';
    var agora;
    var rotulo;
    if (r.saiu || r.falta) {
      var txt = r.saiu ? 'item saiu' : 'sem dado';
      agora = '<b class="saiu">' + txt + '</b>';
      rotulo = txt;
    } else {
      var d = typeof s.pct === 'number' && r.pct != null ? r.pct - s.pct : 0;
      var cls = d >= 0.05 ? 'sobe' : d <= -0.05 ? 'desce' : '';
      var seta = cls === 'sobe' ? ' ▲' : cls === 'desce' ? ' ▼' : '';
      var p = r.pct != null ? fmtPctSinal(r.pct) : '—';
      agora = '<b class="' + cls + '">' + p + seta + '</b>';
      rotulo = 'agora ' + p + (cls === 'sobe' ? ', subiu' : cls === 'desce' ? ', caiu' : '');
    }
    return '<button type="button" class="av-sv' + (atual ? ' on' : '') + '" data-sv="' + j + '" aria-label="' +
      esc('Abrir trade salva: ' + rotulo + ', era ' + era) + '">' +
      '<span class="av-sv-it">' + fotosLado(s.dou || []) + '<span class="av-sv-seta">→</span>' + fotosLado(s.recebo || []) + '</span>' +
      agora + '<small>era ' + esc(era) + '</small></button>';
  }
  function desenharOlho(atual) {
    var caixa = $('av-olho');
    caixa.classList.toggle('oculto', !SALVAS.length);
    if (!SALVAS.length) return;
    $('av-olho-n').textContent = SALVAS.length + (SALVAS.length === 1 ? ' salva' : ' salvas') + ' · toque para abrir';
    var lista = $('av-olho-lista');
    var rolagem = lista.scrollLeft;
    lista.innerHTML = SALVAS.map(function (s, j) { return cartaoSalva(s, j, j === atual); }).join('');
    lista.scrollLeft = rolagem;
  }
  function desenharSalvar(dou, rec, atual) {
    var b = $('av-salvar');
    var mostra = dou.length > 0 && rec.length > 0;
    b.classList.toggle('oculto', !mostra);
    $('av-veredito').classList.toggle('com-salvar', mostra);
    b.setAttribute('aria-pressed', atual >= 0 ? 'true' : 'false');
    b.innerHTML = atual >= 0 ? '<i aria-hidden="true">★</i>Salva' : '<i aria-hidden="true">☆</i>Salvar';
  }
  function gravarSalvas() {
    var f = document.createElement('iframe');
    f.style.display = 'none';
    f.src = P.ponte + 'salvas?d=' + encodeURIComponent(JSON.stringify(SALVAS)) + '&t=' + Date.now();
    document.body.appendChild(f);
    setTimeout(function () { if (f.parentNode) f.parentNode.removeChild(f); }, 5000);
  }
  function alternarSalva() {
    var j = indiceSalva();
    if (j >= 0) {
      SALVAS.splice(j, 1);
      origem = null;
    } else {
      var dou = proposta.dou.map(resolver);
      var rec = proposta.recebo.map(resolver);
      if (!dou.length || !rec.length || dou.indexOf(null) >= 0 || rec.indexOf(null) >= 0) return;
      var td = somar(dou, proposta.robuxDou, false);
      var tr = somar(rec, proposta.robuxRecebo, false);
      var v = veredito(dou, rec, td, tr, tipoTroca(td, tr));
      var p = pctTrade(td, tr);
      var s = {
        dou: proposta.dou.map(function (e, k) { return e.u ? { u: String(e.u), id: String(dou[k].id) } : { id: String(e.id) }; }),
        recebo: proposta.recebo.map(function (e) { return { id: String(e.id) }; }),
        robuxDou: inteiro(proposta.robuxDou),
        robuxRecebo: inteiro(proposta.robuxRecebo),
        pct: p == null ? null : Math.round(p * 10) / 10,
        nivel: v ? v.nivel : null,
        titulo: v ? v.titulo : '',
        em: Date.now(),
      };
      SALVAS.unshift(s);
      // Máximo de 20: a mais velha (a última) sai.
      if (SALVAS.length > MAX_SALVAS) SALVAS.length = MAX_SALVAS;
      origem = { em: s.em, chave: chaveTrade(proposta) };
    }
    gravarSalvas();
    atualizar();
  }
  // Toque no cartão: a trade vai para Dou/Recebo (com os Robux) e o veredito
  // já é o de agora. Item que saiu do inventário fica de fora, com um aviso.
  function abrirSalva(j) {
    var s = SALVAS[j];
    if (!s) return;
    carregarTrade(s, s.em);
  }
  // v8.29: o botão "Avaliar" do Plano põe a troca aqui (como uma salva, sem origem).
  window.thAvaliarTrade = function (t) {
    if (t) carregarTrade(t, null);
  };
  function carregarTrade(s, em) {
    fecharDesfazer();
    var antes = { proposta: proposta, origem: origem, avisos: avisosCarga };
    avisosCarga = [];
    var nova = { dou: [], recebo: [], robuxDou: inteiro(s.robuxDou), robuxRecebo: inteiro(s.robuxRecebo) };
    // v8.30: sem origem (troca vinda do Plano) o aviso fala só "desta troca".
    var onde = em != null ? 'desta trade salva' : 'desta troca';
    (s.dou || []).forEach(function (e) {
      var ent = e.u ? { u: String(e.u) } : { id: String(e.id) };
      if (resolver(ent) && nova.dou.length < P.maxItens) nova.dou.push(ent);
      else if (e.u) avisosCarga.push('Um item seu ' + onde + ' saiu do inventário e ficou de fora.');
      else avisosCarga.push('Um item ' + onde + ' não está no catálogo e ficou de fora.');
    });
    (s.recebo || []).forEach(function (e) {
      var ent = { id: String(e.id) };
      if (resolver(ent) && nova.recebo.length < P.maxItens) nova.recebo.push(ent);
      else avisosCarga.push('Um item ' + onde + ' não está no catálogo e ficou de fora.');
    });
    proposta = nova;
    origem = em != null ? { em: em, chave: chaveTrade(nova) } : null;
    mostrarProposta();
    // A proposta que estava montada volta pelo "Desfazer".
    var a = antes.proposta;
    if ((a.dou.length || a.recebo.length || a.robuxDou || a.robuxRecebo) && chaveTrade(a) !== chaveTrade(nova)) {
      desf.antes = antes;
      avisarDesfazer('A proposta anterior saiu');
    }
  }
  function mostrarProposta() {
    $('rb-dou').value = proposta.robuxDou || '';
    $('rb-recebo').value = proposta.robuxRecebo || '';
    abrirMotivos(false);
    atualizar();
    pedirVendas();
  }

  // ---------- Desenho ----------
  // v7.9: Baixa e Terrível em vermelho (o laranja ficou só para risco e hold).
  function corDem(d) {
    return d === 0 || d === 1 ? 'neg' : d >= 3 ? 'pos' : '';
  }
  // v7.9: cor das vendas/dia pela régua de giro (a mesma dos Anúncios).
  function corVendas(i, ln) {
    var c = ln && ln.v != null ? giroCor(ln.v, valorEfetivo(i), P.giro) : null;
    return c === 'pos' || c === 'neg' ? c : '';
  }
  function miniatura(id) {
    return THUMBS[id] ? '<img class="thumb" src="' + esc(THUMBS[id]) + '" alt="">' : '<span class="thumb"></span>';
  }
  // ---------- v6.12: vendas/dia na linha do item ----------
  // As vendas/dia vêm do que o Scriptable guardou (dados/cartoes.json, a mesma
  // fila do Inventário). Os itens da proposta são pedidos ao abrir a aba e ao
  // adicionar um item, uma vez por abertura; até a resposta, "…/dia".
  // v7.6: o OP saiu daqui; fica só na tela do item (cartao.js).
  var LINHAS = D.linhas || {};
  var vendas = { pedidos: 0, pedidosPor: {}, pendentes: {}, respostas: 0, timer: null };
  // A resposta da fila redesenha a aba toda (é barato: no máximo 8 itens).
  function redesenharItens() {
    atualizar();
  }
  function pedirVendas() {
    var ids = [];
    proposta.dou.concat(proposta.recebo).forEach(function (e) {
      var i = resolver(e);
      if (i && !i.foraRolimons && !vendas.pedidosPor[i.id] && ids.indexOf(i.id) < 0) ids.push(i.id);
    });
    if (!ids.length) return;
    ids.forEach(function (id) {
      vendas.pedidosPor[id] = 1;
      vendas.pendentes[id] = 1;
    });
    vendas.pedidos++;
    var f = document.createElement('iframe');
    f.style.display = 'none';
    f.src = P.ponte + 'linhas?ids=' + ids.join(',') + '&t=' + Date.now();
    document.body.appendChild(f);
    setTimeout(function () { if (f.parentNode) f.parentNode.removeChild(f); }, 5000);
    // Sem resposta (Scriptable ocupado ou fechado): tira o "…" depois de 2 min.
    clearTimeout(vendas.timer);
    vendas.timer = setTimeout(function () {
      vendas.pendentes = {};
      redesenharItens();
      atualizarDiagPonte();
    }, 120000);
    redesenharItens();
    atualizarDiagPonte();
  }
  window.thAbrirAvaliar = pedirVendas;
  window.thAoReceberLinhas = function (mapa) {
    var mexeu = false;
    for (var id in mapa) {
      if (mapa[id]) LINHAS[id] = mapa[id];
      if (vendas.pendentes[id]) {
        delete vendas.pendentes[id];
        vendas.respostas++;
        mexeu = true;
      }
      if (mapa[id] && !mexeu) {
        mexeu = proposta.dou.concat(proposta.recebo).some(function (e) {
          var i = resolver(e);
          return i && i.id === id;
        });
      }
    }
    if (mexeu) {
      redesenharItens();
      atualizarDiagPonte();
    }
  };

  // v7.6 (protótipo final, A2): uma linha da largura toda por item: foto
  // pequena, nome inteiro, "vendas/dia · demanda" embaixo (hold e simulação
  // também ficam nessa linha) e, à direita, RAP (lilás) e Value ("—" sem value).
  function milhao(n) {
    return n >= 999999.5 ? ' av-gr' : '';
  }
  function blocoItem(i, lado, k) {
    var s = [];
    var ln = LINHAS[i.id];
    if (ln && ln.tv) s.push('<span class="' + corVendas(i, ln) + '">' + esc(ln.tv) + '</span>');
    else if (vendas.pendentes[i.id]) s.push('…/dia');
    if (i.dem >= 0) s.push('<span class="' + corDem(i.dem) + '">' + esc(P.demandaCurta[i.dem]) + '</span>');
    if (i.hold) s.push('hold');
    if (lado === 'dou' && !i.doInventario) s.push('simulação');
    // v7.9 (AV-1): a linha virou <div role=button> para caber o ✕ (botão dentro de botão não vale).
    // v8.30 (Mosaico): bloco com a foto em cima, nome, "vendas · demanda" e as
    // duas casinhas RAP | Value; o ✕ fica no canto.
    return (
      '<div role="button" tabindex="0" class="av-tile" data-k="' + k + '">' +
      '<button type="button" class="av-x" data-x="' + k + '" aria-label="Tirar ' + esc(i.nome) + ' da proposta">✕</button>' +
      miniatura(i.id) +
      '<span class="nm">' + esc(i.nome) + '</span>' +
      (s.length ? '<span class="mt">' + s.join(' · ') + '</span>' : '') +
      '<span class="n"><span><i>RAP</i><b class="r' + milhao(i.rap) + '">' + fmtNum(i.rap) + '</b></span>' +
      '<span><i>Value</i>' + (i.value != null ? '<b class="' + milhao(i.value) + '">' + fmtNum(i.value) + '</b>' : '<b class="sem">—</b>') + '</span></span></div>'
    );
  }
  function desenharLado(lado, itens) {
    // v8.22 (AV-1): lado vazio mostra uma frase cinza, não um bloco em branco.
    $('av-' + lado).setAttribute('data-n', String(itens.length));
    $('av-' + lado).innerHTML = itens.length
      ? itens.map(function (i, k) { return blocoItem(i, lado, k); }).join('')
      : '<p class="av-vazio">' + (lado === 'dou' ? 'Comece pelo que você dá.' : 'Depois, o que você recebe.') + '</p>';
    $('add-' + lado).disabled = itens.length >= P.maxItens;
  }
  // Total do lado em value base (Robux incluídos; no Recebo, o que chega).
  // v7.6: aparece sempre, inclusive com 1 item.
  // v8.30 (Mosaico): o RAP total do lado fica no mesmo bloco, embaixo do value;
  // o "inclui N Robux" saiu (a moeda lilás do campo já mostra). Com Robux, o
  // campo vira a moeda (classe cheio).
  function desenharTotal(lado, t, n) {
    var tem = n > 0 || t.robux > 0;
    $('tot-' + lado).textContent = tem ? fmtNum(t.value) : '—';
    $('tot-' + lado).classList.toggle('av-gr', !!milhao(t.value));
    $('trap-' + lado).classList.toggle('oculto', !tem);
    $('rapt-' + lado).textContent = fmtNum(t.rap);
    $('rbl-' + lado).classList.toggle('cheio', t.robux > 0);
  }

  function somar(itens, robuxBruto, recebe) {
    return somarLado(itens, robuxBruto, recebe, P);
  }
  function tipoTroca(td, tr) {
    return tipoTrocaLados(td, tr);
  }
  // ---------- Contraproposta (LC-3): o menor pedido que vira "Vale a pena" ----------
  // Cada saída é conferida com o próprio veredito (a forma pode mudar quando
  // entra ou sai um item). null = já vale, é "Cuidado" ou falta um lado.
  function contraproposta(dou, rec, td, tr, v) {
    if (!v || v.nivel == null || v.nivel < 0 || v.nivel >= 3 || !dou.length || !rec.length || !(td.value > 0)) return null;
    var rD = proposta.robuxDou;
    var rR = proposta.robuxRecebo;
    function vale(d, r, a, b) {
      var x = somar(d, a, false);
      var y = somar(r, b, false);
      var n = calcularVeredito(d, r, x, y, tipoTroca(x, y), b, P);
      return !!n && n.nivel >= 3;
    }
    // Do "Vale a pena" e do "Vale muito" (se a demanda derruba um nível).
    function metas(tipo) {
      var g = tipo === 'upgrade' ? P.reguaUp : tipo === 'downgrade' ? P.reguaDown : null;
      return g ? [g[2], g[3]] : [P.faixa, P.forte];
    }
    function dezena(n) { return Math.ceil(n / 10 - 1e-9) * 10; }
    var c = { menos: null, robux: 0, item: 0, tirar: -1 };
    metas(tipoTroca(td, tr)).forEach(function (m) {
      var k = 1 + m / 100;
      // Você já põe Robux: pôr menos vem antes de pedir de volta.
      if (rD > 0 && c.menos == null) {
        var fica = Math.floor((rD - (td.value - tr.value / k)) / 10) * 10;
        if (fica >= 0 && fica < rD && vale(dou, rec, fica, rR)) c.menos = fica;
      }
      // Robux que chega, até o limite do Roblox (metade do value dos itens dele).
      var chega = dezena(td.value * k - tr.value);
      if (!rD && !c.robux && chega > 0 && (rR + chega) / (1 - P.taxaRobux) <= (tr.value - rR) * 0.5 && vale(dou, rec, rD, rR + chega)) c.robux = chega;
    });
    // Mais um item dele (value mínimo).
    if (rec.length < P.maxItens) {
      metas(tipoTroca(td, { qtd: tr.qtd + 1, value: td.value * 2, robux: rR })).forEach(function (m) {
        var y = dezena(td.value * (1 + m / 100) - tr.value);
        if (!c.item && y > 0 && vale(dou, rec.concat([{ value: y, rap: y, dem: 2, rap24: null }]), rD, rR)) c.item = y;
      });
    }
    // Um item seu a menos: a saída de menor ganho (sem pesar a mão).
    if (dou.length > 1) {
      var menor = Infinity;
      dou.forEach(function (i, k) {
        var d = dou.filter(function (x, j) { return j !== k; });
        var p = pctTrade(somar(d, rD, false), tr);
        if (p != null && p < menor && p <= P.reguaDown[3] && vale(d, rec, rD, rR)) { menor = p; c.tirar = k; }
      });
    }
    return c.menos != null || c.robux || c.item || c.tirar >= 0 ? c : null;
  }
  var contra = null;
  function desenharContra(c, dou) {
    contra = c;
    $('av-ct').classList.toggle('oculto', !c);
    if (!c) { $('av-ct-l').innerHTML = ''; return; }
    function bt(acao, rotulo, valor) {
      return '<button type="button" data-ct="' + acao + '"><small>' + rotulo + '</small><b>' + valor + '</b></button>';
    }
    $('av-ct-l').innerHTML =
      (c.menos != null ? bt('menos', c.menos ? 'Baixe seus Robux para' : 'Seus Robux', c.menos ? (window.TH_RBX || '') + fmtNum(c.menos) : 'Tire todos') : '') +
      (c.robux ? bt('robux', 'Peça Robux (que chega)', (window.TH_RBX || '') + '+' + fmtNum(c.robux)) : '') +
      (c.item ? bt('item', 'Peça mais um item', fmtNum(c.item) + ' ou mais') : '') +
      (c.tirar >= 0 ? bt('tirar', 'Tire o seu', esc(dou[c.tirar].nome)) : '');
  }
  $('av-ct-l').addEventListener('click', function (ev) {
    var b = ev.target.closest('[data-ct]');
    var c = contra;
    if (!b || !c) return;
    var acao = b.getAttribute('data-ct');
    if (acao === 'item') { abrirBusca('recebo', c.item); return; }
    if (acao === 'tirar') { tirarItem('dou', c.tirar); return; }
    if (acao === 'menos') {
      proposta.robuxDou = c.menos;
      $('rb-dou').value = c.menos || '';
    } else {
      proposta.robuxRecebo += c.robux;
      $('rb-recebo').value = proposta.robuxRecebo;
    }
    atualizar();
  });

  function montarAlertas(dou, rec, tipo, td, tr) {
    var L = [];
    var porChave = {};
    // Avisos iguais (cópias do mesmo item) aparecem uma vez só, com a contagem.
    function add(i, txt, cor) {
      var chave = (i ? i.nome : '') + '|' + txt;
      if (porChave[chave]) {
        porChave[chave].n++;
        return;
      }
      porChave[chave] = { nome: i ? i.nome : null, txt: txt, cor: cor, n: 1 };
      L.push(porChave[chave]);
    }
    avisosCarga.forEach(function (t) { add(null, t, 'warn'); });
    // RG-11: ganho fora do normal para a forma da trade.
    var pctT = dou.length && rec.length ? pctTrade(td, tr) : null;
    if (pctT != null && (tipo === 'upgrade' ? pctT >= 0 : pctT >= (tipo ? 25 : P.forte))) {
      add(null, 'bom demais: confira por que a pessoa aceitaria', 'warn');
    }
    rec.forEach(function (i) {
      // RG-5: os dois sinais que os Anúncios já usavam (só aviso; não mudam o veredito).
      var ln = LINHAS[i.id];
      if (corVendas(i, ln) === 'neg') add(i, 'vende pouco (' + (ln.tv || fmtNum(ln.v) + '/dia') + '): pode ficar parado', 'warn');
      if (ln && ln.b > 0 && i.value != null && i.value >= (1 + P.giro.riscoPct / 100) * Math.max(i.rap, ln.b)) {
        add(i, 'value bem acima do RAP e do Best: pode cair', 'warn');
      }
      if (i.projected) {
        add(i, i.value == null
          ? 'projected sem value: o RAP está inflado e entra inteiro no value'
          : 'projected: o RAP está inflado, confie no value', 'neg');
      }
      if (i.dem === 0) add(i, 'demanda terrível (difícil revender)', 'neg');
      else if (i.dem === 1) add(i, 'demanda baixa', 'warn');
      if (i.tend === 0) add(i, 'tendência de queda', 'warn');
      if (i.hyped) add(i, 'hyped: o preço pode estar inflado pela moda', 'warn');
      if (i.rap24 != null && i.rap24 >= P.alertaRap24) add(i, 'RAP subiu ' + fmtPct(i.rap24) + ' em 24h (pode ser manipulação)', 'neg');
      if (i.val24 && fmtVar(i.val24)) add(i, 'value mudou ' + fmtVar(i.val24) + ' em 24h', i.val24 > 0 ? 'pos' : 'warn');
    });
    dou.forEach(function (i) {
      if (i.hold) add(i, 'está em hold e não pode ser trocado agora', 'neg');
      if (!i.doInventario) add(i, 'não está no seu inventário (simulação)', 'sub');
      if (i.dem >= 3 && i.tend === 3) add(i, 'você está dando um item com demanda alta e em alta', 'warn');
      if (i.val24 && fmtVar(i.val24)) add(i, 'value mudou ' + fmtVar(i.val24) + ' em 24h', 'sub');
    });
    // v7.0: as explicações da régua (upgrade/downgrade) e da taxa do Robux
    // foram para a Ajuda; aqui ficam só os alertas.
    return L;
  }
  // v7.0: só os alertas vermelhos e laranja. v7.6 (E2): ficam no painel do
  // "Motivos" da barra, embaixo dos motivos, depois de uma linha fina.
  function desenharAlertas(L) {
    var fortes = L.filter(function (x) { return x.cor === 'neg' || x.cor === 'warn'; });
    // Quantos alertas há, à vista na barra (o texto fica no painel dos Motivos).
    $('av-na').textContent = fortes.length || '';
    $('av-na').classList.toggle('oculto', !fortes.length);
    $('av-na').setAttribute('aria-label', fortes.length + (fortes.length === 1 ? ' alerta' : ' alertas'));
    $('av-alertas').classList.toggle('oculto', !fortes.length);
    $('av-alertas').innerHTML = fortes.map(function (x) {
      return '<li><span class="marca ' + x.cor + '">!</span><span class="txt">' +
        (x.nome ? '<b>' + esc(x.nome) + '</b>' + (x.n > 1 ? ' (' + x.n + ' cópias)' : '') + ': ' : '') +
        '<span class="' + x.cor + '">' + esc(x.txt) + '</span></span></li>';
    }).join('');
  }

  // ---------- Veredito (mensagem "vale ou não a pena") ----------
  // A regra fica em calcularVeredito (compartilhada com a aba Anúncios).
  function veredito(dou, rec, td, tr, tipo) {
    return calcularVeredito(dou, rec, td, tr, tipo, proposta.robuxRecebo, P);
  }
  // v7.0: barra presa embaixo (a % grande na cor do veredito + o selo · W/F/L +
  // a forma). v7.6 (B3): os motivos curtos ficam no painel que a barra abre.
  // Sem proposta, a barra fica sem o "Motivos" e o painel fecha.
  var motAberto = false;
  function abrirMotivos(abre) {
    motAberto = !!abre;
    $('av-painel').classList.toggle('oculto', !motAberto);
    $('av-veredito').classList.toggle('aberto', motAberto);
    $('av-barra').setAttribute('aria-expanded', motAberto ? 'true' : 'false');
  }
  function textoMotivo(m) {
    // Motivo curto: { r: rótulo, t: texto, c: cor do texto }.
    return (m.r ? '<b>' + esc(m.r) + '</b>: ' : '') + '<span class="' + esc(m.c || '') + '">' + esc(m.t) + '</span>';
  }
  function desenharVeredito(v, td, tr) {
    var el = $('av-veredito');
    var mot = $('av-ver-motivos');
    $('av-ver-titulo').classList.toggle('oculto', !v);
    $('av-mbt').classList.toggle('oculto', !v);
    if (!v) {
      el.setAttribute('data-cor', 'vazio');
      $('av-ver-pct').textContent = '';
      $('av-ver-pct').classList.add('oculto');
      $('av-ver-sub').textContent = 'Adicione itens nos dois lados para ver o veredito';
      mot.innerHTML = '';
      abrirMotivos(false);
      return;
    }
    var cor = corVeredito(v);
    $('av-ver-pct').classList.remove('oculto');
    el.setAttribute('data-cor', cor);
    $('av-ver-titulo').setAttribute('data-cor', cor);
    $('av-ver-titulo').textContent = tituloWFL(v);
    var pct = '—';
    var sub = v.forma || '';
    if (v.nivel != null) {
      var dif = tr.value - td.value;
      var difTxt = (dif > 0 ? '+' : '') + fmtNum(dif);
      pct = td.value > 0 ? fmtPctSinal((dif / td.value) * 100) : difTxt;
      sub = (v.forma ? v.forma + ' · ' : '') + difTxt + ' em value';
    }
    $('av-ver-pct').textContent = pct;
    $('av-ver-sub').textContent = sub;
    mot.innerHTML = v.motivos.map(function (m) { return '<li><span>' + textoMotivo(m) + '</span></li>'; }).join('');
  }

  function atualizar() {
    var dou = proposta.dou.map(resolver);
    var rec = proposta.recebo.map(resolver);
    desenharLado('dou', dou);
    desenharLado('recebo', rec);
    var td = somar(dou, proposta.robuxDou, false);
    // v8.12.0: o Robux do Recebo já é o que chega (sem taxa a descontar).
    var tr = somar(rec, proposta.robuxRecebo, false);
    var tipo = tipoTroca(td, tr);
    desenharTotal('dou', td, dou.length);
    desenharTotal('recebo', tr, rec.length);
    // v8.22 (AV-1): "Limpar" só quando há algo na proposta.
    $('av-limpar').classList.toggle('oculto', !dou.length && !rec.length && !td.robux && !tr.robux);
    var v = veredito(dou, rec, td, tr, tipo);
    desenharVeredito(v, td, tr);
    desenharContra(contraproposta(dou, rec, td, tr, v), dou);
    desenharAlertas(montarAlertas(dou, rec, tipo, td, tr));
    // v8.27: botão "☆ Salvar"/"★ Salva" e a faixa "De olho" (recalculada com os números de hoje).
    var atual = indiceSalva();
    desenharSalvar(dou, rec, atual);
    desenharOlho(atual);
    salvar();
    atualizarDiagPonte();
    pedirMiniaturas(dou.concat(rec).map(function (i) { return i.id; }).concat(idsSalvas()));
  }

  // ---------- Busca (folha) ----------
  // v7.9 (AV-2): começa sempre em Por RAP e não salva (igual à Ordem do Perfil).
  var busca = { lado: 'dou', fonte: 'inv', ordem: 'rap', timer: null, resultados: [], externo: null, minimo: 0 };
  // Dois índices do catálogo, do maior para o menor: por valor efetivo e por RAP.
  // Cada linha: [id, nome minúsculo, sigla minúscula, valor efetivo, RAP]
  var indice = null;
  var indiceRap = null;
  function montarIndice() {
    var base = Object.keys(C).map(function (id) {
      var c = C[id];
      return [id, c[0].toLowerCase(), c[1].toLowerCase(), c[3] > 0 ? c[3] : Math.max(c[2], 0), Math.max(c[2], 0)];
    });
    indice = base.slice().sort(function (x, y) { return y[3] - x[3]; });
    indiceRap = base.slice().sort(function (x, y) { return y[4] - x[4]; });
  }
  function detalheBusca(i) {
    var d = [];
    if (i.sigla) d.push(i.sigla);
    d.push(P.demandaCurta[i.dem] || '?');
    if (i.serial) d.push('#' + i.serial);
    if (i.projected) d.push('projected');
    if (i.hold) d.push('hold');
    return d.join(' · ');
  }
  // Menos toques: no Recebo, antes de digitar, itens do catálogo que servem. Com
  // busca.minimo (contraproposta) = a partir desse value; senão = perto do que
  // falta para igualar o Dou. Só demanda Normal para cima (sem dado vai depois),
  // sem projected, hyped, RAP disparando nem value muito acima do RAP.
  function itensPerto() {
    if (busca.lado !== 'recebo' || busca.externo) return null;
    var alvo = busca.minimo;
    if (!alvo) {
      if (!proposta.dou.length) return null;
      alvo = somar(proposta.dou.map(resolver), proposta.robuxDou, false).value -
        somar(proposta.recebo.map(resolver), proposta.robuxRecebo, false).value;
    }
    if (!(alvo >= 50)) return null;
    var de = busca.minimo ? alvo : alvo * 0.85;
    var ate = busca.minimo ? alvo * 1.25 + 50 : alvo * 1.15;
    var usados = {};
    proposta.dou.concat(proposta.recebo).forEach(function (e) { var i = resolver(e); if (i) usados[i.id] = 1; });
    var l = [];
    for (var id in C) {
      var i = deCatalogo(id);
      var vb = valorEfetivo(i);
      if (!(vb >= de && vb <= ate) || usados[id] || i.projected || i.hyped || !(i.rap > 0) || i.dem === 0 || i.dem === 1) continue;
      if (i.value != null && i.value >= (1 + P.giro.riscoPct / 100) * i.rap) continue;
      if (i.rap24 != null && i.rap24 >= P.alertaRap24) continue;
      l.push({ e: { id: id }, i: i, nota: Math.abs(vb - alvo) / alvo + (i.dem >= 2 ? 0 : 1) });
    }
    l.sort(function (x, y) { return x.nota - y.nota; });
    return { alvo: alvo, itens: l.slice(0, P.maxBusca) };
  }
  function listarBusca() {
    var q = $('fb-q').value.trim().toLowerCase();
    var res = [];
    var info = '';
    var perto = busca.fonte === 'cat' && q.length < 2 ? itensPerto() : null;
    if (perto && !perto.itens.length) perto = null;
    $('fb-info').classList.toggle('fb-dica', !!perto);
    if (busca.fonte === 'inv') {
      var usados = {};
      proposta.dou.forEach(function (e) { if (e.u) usados[e.u] = 1; });
      ordemInv.forEach(function (u) {
        if (usados[u]) return;
        var i = deInventario(u);
        if (q && (i.nome + ' ' + i.sigla).toLowerCase().indexOf(q) < 0) return;
        res.push({ e: { u: u }, i: i });
      });
      var chave = busca.ordem === 'rap'
        ? function (r) { return r.i.rap; }
        : function (r) { return valorEfetivo(r.i); };
      res.sort(function (x, y) { return chave(y) - chave(x); });
      if (!res.length) {
        info = !ordemInv.length ? 'Nenhum item no seu inventário agora. Use o Catálogo para simular.' :
          q ? 'Nada com esse nome no seu inventário.' : 'Todos os seus itens já estão na proposta.';
      }
    } else if (perto) {
      var ordemPerto = busca.ordem === 'rap'
        ? function (r) { return r.i.rap; }
        : function (r) { return valorEfetivo(r.i); };
      res = perto.itens.sort(function (x, y) { return ordemPerto(y) - ordemPerto(x); });
      info = (busca.minimo ? 'Itens de ' + fmtNum(perto.alvo) + ' ou mais' : 'Itens perto de ' + fmtNum(perto.alvo)) + '. Ou digite o nome.';
    } else if (q.length < 2) {
      info = 'Digite pelo menos 2 letras do nome ou a sigla.';
    } else {
      if (!indice) montarIndice();
      var lista = busca.ordem === 'rap' ? indiceRap : indice;
      var exatos = [];
      var outros = [];
      for (var k = 0; k < lista.length; k++) {
        var x = lista[k];
        if (x[2] && x[2] === q) exatos.push(x[0]);
        else if (outros.length < P.maxBusca && (x[1].indexOf(q) >= 0 || (x[2] && x[2].indexOf(q) === 0))) outros.push(x[0]);
      }
      exatos.concat(outros).slice(0, P.maxBusca).forEach(function (id) {
        res.push({ e: { id: id }, i: deCatalogo(id) });
      });
      if (!res.length) info = 'Nada com esse nome no catálogo. Tente a sigla.';
    }
    busca.resultados = res;
    $('fb-info').textContent = info;
    $('fb-lista').innerHTML = res.map(function (r, k) {
      var i = r.i;
      return '<button class="fb-item" data-k="' + k + '">' + miniatura(i.id) +
        '<span class="fb-txt"><span class="nome">' + esc(i.nome) + '</span><span class="det">' + esc(detalheBusca(i)) + '</span></span>' +
        '<span class="fb-num"><span class="fb-rot">RAP</span><span class="r">' + fmtNum(i.rap) + '</span></span>' +
        '<span class="fb-num"><span class="fb-rot">Value</span>' + (i.value != null ? fmtNum(i.value) : '<span class="sem">—</span>') + '</span></button>';
    }).join('');
    if (busca.fonte === 'cat') pedirMiniaturas(res.map(function (r) { return r.i.id; }));
  }
  function fonteBusca(f) {
    busca.fonte = f;
    var bs = document.querySelectorAll('#fb-seg button');
    for (var k = 0; k < bs.length; k++) bs[k].classList.toggle('on', bs[k].getAttribute('data-f') === f);
    $('fb-q').placeholder = f === 'inv' ? 'Buscar no seu inventário' : 'Nome ou sigla do item';
    listarBusca();
  }
  function abrirBusca(lado, minimo) {
    if (proposta[lado].length >= P.maxItens) return;
    busca.lado = lado;
    busca.minimo = minimo || 0;
    $('fb-titulo').textContent = 'Adicionar em ' + NOMES_LADO[lado];
    $('fb-seg').classList.toggle('oculto', lado !== 'dou');
    $('fb-q').value = '';
    $('fb-fundo').classList.remove('oculto');
    $('fb-folha').classList.remove('oculto');
    fonteBusca(lado === 'dou' ? 'inv' : 'cat');
    $('fb-lista').scrollTop = 0;
    // Com sugestões na lista, o teclado não sobe por cima delas.
    if (lado === 'recebo' && !busca.resultados.length) $('fb-q').focus();
  }
  function fecharBusca() {
    $('fb-q').blur();
    $('fb-fundo').classList.add('oculto');
    $('fb-folha').classList.add('oculto');
    // v8.10: a busca pode ter sido aberta por outra tela (trade antiga do Diário).
    busca.externo = null;
    $('fb-fundo').classList.remove('sobre-ti');
    $('fb-folha').classList.remove('sobre-ti');
  }
  // v8.10: a mesma folha de busca, só no catálogo, para outra tela (o Diário,
  // na trade antiga). O item escolhido vai para aoEscolher em vez da proposta:
  // { id, nome, value, rap, thumb }. A folha sobe por cima das telas cheias.
  window.thBuscarItem = function (titulo, aoEscolher) {
    busca.externo = aoEscolher;
    $('fb-titulo').textContent = titulo;
    $('fb-seg').classList.add('oculto');
    $('fb-q').value = '';
    $('fb-fundo').classList.add('sobre-ti');
    $('fb-folha').classList.add('sobre-ti');
    $('fb-fundo').classList.remove('oculto');
    $('fb-folha').classList.remove('oculto');
    fonteBusca('cat');
    $('fb-q').focus();
  };

  // ---------- Item da proposta: tela do item (v6.10, cartao.js) ----------
  // Os dados do item são buscados só neste toque. "Remover da proposta" fica no fim da tela.
  function abrirMenu(lado, k) {
    var e = proposta[lado][k];
    var i = e && resolver(e);
    if (!i || !window.thItem) return;
    window.thItem.abrir({
      id: i.id,
      nome: i.nome,
      thumb: THUMBS[i.id] || null,
      remover: function () {
        var pos = proposta[lado].indexOf(e);
        if (pos >= 0) proposta[lado].splice(pos, 1);
        fecharDesfazer();
        atualizar();
      },
    });
  }

  // ---------- v7.9 (AV-1): tirar pelo ✕ da linha, com "Desfazer" ----------
  // antes = a proposta inteira trocada por uma salva ou pela do Plano.
  var desf = { timer: null, lado: null, pos: -1, e: null, antes: null };
  function fecharDesfazer() {
    clearTimeout(desf.timer);
    desf.e = null;
    desf.antes = null;
    $('av-desf').classList.add('oculto');
  }
  function avisarDesfazer(txt) {
    $('av-desf-t').textContent = txt;
    $('av-desf').classList.remove('oculto');
    clearTimeout(desf.timer);
    desf.timer = setTimeout(fecharDesfazer, 6000);
  }
  function tirarItem(lado, k) {
    var e = proposta[lado][k];
    if (!e) return;
    var i = resolver(e);
    proposta[lado].splice(k, 1);
    desf.lado = lado;
    desf.pos = k;
    desf.e = e;
    desf.antes = null;
    avisarDesfazer((i ? i.nome : 'O item') + ' saiu do ' + NOMES_LADO[lado]);
    atualizar();
  }
  $('av-desf-b').addEventListener('click', function () {
    if (desf.antes) {
      proposta = desf.antes.proposta;
      origem = desf.antes.origem;
      avisosCarga = desf.antes.avisos;
      mostrarProposta();
    } else if (desf.e && proposta[desf.lado].length < P.maxItens) {
      proposta[desf.lado].splice(Math.min(desf.pos, proposta[desf.lado].length), 0, desf.e);
      atualizar();
    }
    fecharDesfazer();
  });

  // ---------- Ponte de miniaturas (página -> Scriptable -> página) ----------
  function atualizarDiagPonte() {
    var el = $('diag-ponte');
    if (!el) return;
    el.textContent = 'Avaliador: ' + qtdCatalogo + ' itens no catálogo · ponte das miniaturas: ' +
      ponte.pedidos + ' pedido(s), ' + ponte.respostas + ' resposta(s)' +
      (ponte.ultimoErro ? ' · erro: ' + ponte.ultimoErro : '') + ' · proposta salva: ' + (salvaOk ? 'sim' : 'não') +
      ' · vendas/dia: ' + Object.keys(LINHAS).length + ' guardadas, ' + vendas.pedidos + ' pedido(s), ' +
      vendas.respostas + ' resposta(s), ' + Object.keys(vendas.pendentes).length + ' esperando';
  }
  function pedirMiniaturas(ids) {
    var faltam = [];
    ids.forEach(function (id) {
      if (id && !THUMBS[id] && !ponte.tentados[id] && faltam.indexOf(id) < 0) faltam.push(id);
    });
    if (!faltam.length) return;
    faltam = faltam.slice(0, 100);
    faltam.forEach(function (id) { ponte.tentados[id] = 1; });
    ponte.pedidos++;
    var f = document.createElement('iframe');
    f.style.display = 'none';
    f.src = P.ponte + 'miniaturas?ids=' + faltam.join(',');
    document.body.appendChild(f);
    setTimeout(function () { if (f.parentNode) f.parentNode.removeChild(f); }, 5000);
    atualizarDiagPonte();
  }
  window.receberMiniaturas = function (m, erro) {
    ponte.respostas++;
    if (erro) ponte.ultimoErro = String(erro);
    var novas = 0;
    for (var id in m || {}) {
      if (m[id] && !THUMBS[id]) {
        THUMBS[id] = m[id];
        novas++;
      }
    }
    atualizarDiagPonte();
    if (novas) {
      atualizar();
      if (!$('fb-folha').classList.contains('oculto')) listarBusca();
      // A aba Anúncios usa as mesmas miniaturas (objeto compartilhado).
      if (window.thAoReceberMiniaturas) {
        try { window.thAoReceberMiniaturas(); } catch (e) {}
      }
      // v5.4: a tela de Ajuda também usa as miniaturas (cartões de exemplo).
      if (window.thAjudaMiniaturas) {
        try { window.thAjudaMiniaturas(); } catch (e) {}
      }
    }
  };
  // A aba Anúncios pede miniaturas pela mesma ponte.
  window.thPedirMiniaturas = pedirMiniaturas;

  // ---------- Eventos ----------
  ['dou', 'recebo'].forEach(function (lado) {
    var chave = lado === 'dou' ? 'robuxDou' : 'robuxRecebo';
    var inp = $('rb-' + lado);
    $('add-' + lado).addEventListener('click', function () { abrirBusca(lado); });
    $('av-' + lado).addEventListener('click', function (ev) {
      var x = ev.target.closest('[data-x]');
      if (x) {
        tirarItem(lado, Number(x.getAttribute('data-x')));
        return;
      }
      var it = ev.target.closest('[data-k]');
      if (it) abrirMenu(lado, Number(it.getAttribute('data-k')));
    });
    inp.addEventListener('input', function () {
      proposta[chave] = inteiro(inp.value);
      atualizar();
    });
    // v7.0: com o teclado aberto, a barra de baixo e a do veredito somem.
    inp.addEventListener('focus', function () { document.body.classList.add('digitando'); });
    inp.addEventListener('blur', function () { document.body.classList.remove('digitando'); });
  });

  var fbSeg = document.querySelectorAll('#fb-seg button');
  for (var k = 0; k < fbSeg.length; k++) {
    fbSeg[k].addEventListener('click', function () { fonteBusca(this.getAttribute('data-f')); });
  }
  // Ordem da busca (value ou RAP), lembrada no iPhone.
  function marcarOrdem() {
    var bs = document.querySelectorAll('#fb-ordem button');
    for (var k = 0; k < bs.length; k++) bs[k].classList.toggle('on', bs[k].getAttribute('data-o') === busca.ordem);
  }
  var fbOrdem = document.querySelectorAll('#fb-ordem button');
  for (var k = 0; k < fbOrdem.length; k++) {
    fbOrdem[k].addEventListener('click', function () {
      busca.ordem = this.getAttribute('data-o');
      marcarOrdem();
      listarBusca();
    });
  }
  marcarOrdem();
  $('fb-q').addEventListener('input', function () {
    clearTimeout(busca.timer);
    busca.timer = setTimeout(listarBusca, 150);
  });
  $('fb-lista').addEventListener('click', function (ev) {
    var b = ev.target.closest('.fb-item');
    if (!b) return;
    var r = busca.resultados[Number(b.getAttribute('data-k'))];
    if (busca.externo) {
      var fn = busca.externo;
      fecharBusca();
      if (r && r.i) {
        try { fn({ id: r.i.id, nome: r.i.nome, value: r.i.value, rap: r.i.rap, thumb: THUMBS[r.i.id] || null }); } catch (e) {}
      }
      return;
    }
    // O item tirado agora há pouco voltou pela busca: o "Desfazer" o colocaria duas vezes.
    if (r && r.e.u && desf.e && desf.e.u === r.e.u) fecharDesfazer();
    if (r && proposta[busca.lado].length < P.maxItens) proposta[busca.lado].push(r.e);
    fecharBusca();
    atualizar();
    pedirVendas();
  });
  $('fb-fechar').addEventListener('click', fecharBusca);
  $('fb-fundo').addEventListener('click', fecharBusca);
  // v7.6 (B3): um toque na barra do veredito abre os motivos; outro fecha.
  // Sem proposta (barra "Monte os dois lados") o toque não faz nada.
  $('av-barra').addEventListener('click', function () {
    if ($('av-veredito').getAttribute('data-cor') === 'vazio') return;
    abrirMotivos(!motAberto);
  });
  // v8.27: salvar/tirar a trade atual e abrir uma trade da faixa "De olho".
  $('av-salvar').addEventListener('click', alternarSalva);
  $('av-olho-lista').addEventListener('click', function (ev) {
    var c = ev.target.closest('[data-sv]');
    if (c) abrirSalva(Number(c.getAttribute('data-sv')));
  });


  // Limpar pede um segundo toque (sem confirm(), que pode não existir no Scriptable).
  var limparArmado = null;
  $('av-limpar').addEventListener('click', function () {
    var b = this;
    if (!limparArmado) {
      b.textContent = 'Toque de novo para limpar';
      limparArmado = setTimeout(function () {
        limparArmado = null;
        b.textContent = 'Limpar proposta';
      }, 3000);
      return;
    }
    clearTimeout(limparArmado);
    limparArmado = null;
    b.textContent = 'Limpar proposta';
    fecharDesfazer();
    proposta = { dou: [], recebo: [], robuxDou: 0, robuxRecebo: 0 };
    origem = null;
    avisosCarga = [];
    $('rb-dou').value = '';
    $('rb-recebo').value = '';
    atualizar();
  });

  // ---------- Início ----------
  carregar();
  $('rb-dou').value = proposta.robuxDou || '';
  $('rb-recebo').value = proposta.robuxRecebo || '';
  atualizar();
  // v6.12: painel aberto direto no Avaliar (aba lembrada): pede as vendas/dia
  // depois da mesma espera do Inventário (nada na abertura).
  if (!$('aba-avaliar').classList.contains('oculto')) setTimeout(pedirVendas, P.esperaLinhas || 2500);
}

// <script> completo da aba: funções auxiliares + dados + paginaAvaliador.
// Os dados (TH_D) e os parâmetros (TH_P) ficam globais para a aba Anúncios,
// que vem num <script> logo depois e usa as mesmas funções.
function script(json, cfg) {
  return (
    '<script>\n' +
    a.fmtNum.toString() + '\n' +
    a.fmtPct.toString() + '\n' +
    a.fmtPctSinal.toString() + '\n' +
    a.fmtVar.toString() + '\n' +
    valorEfetivo.toString() + '\n' +
    itemDoCatalogo.toString() + '\n' +
    somarLado.toString() + '\n' +
    tipoTrocaLados.toString() + '\n' +
    demandaMediaLado.toString() + '\n' +
    calcularVeredito.toString() + '\n' +
    corVeredito.toString() + '\n' +
    tituloWFL.toString() + '\n' +
    cartao.opFaixas.toString() + '\n' +
    cartao.giroCor.toString() + '\n' +
    'var TH_D = ' + json + ';\n' +
    'var TH_P = ' + serializar(parametros(cfg)) + ';\n' +
    '(' + paginaAvaliador.toString() + ')(TH_D, TH_P);\n' +
    '</script>'
  );
}

module.exports = {
  PONTE,
  parametros,
  // v6.2: para a análise dos anúncios fora da página (notificações do widget).
  compartilhadas: { valorEfetivo, itemDoCatalogo, somarLado, tipoTrocaLados, calcularVeredito },
  prepararDados,
  limparSalvas,
  inventarioCompacto,
  serializar,
  secao,
  folhas,
  css,
  script,
};
