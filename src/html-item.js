// Painel: helpers de texto e a linha de item do Perfil. Parte de html.js (v8.3.6).
const a = require('analise');
const cartao = require('cartao');

function esc(s) {
  const mapa = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => mapa[c]);
}

// v7.9: demanda Baixa e Terrível em vermelho (antes a Baixa era laranja, a cor
// de risco); é a mesma leitura da régua de giro dos Anúncios.
function corDemanda(d) {
  if (d === 0 || d === 1) return 'neg';
  if (d >= 3) return 'pos';
  return '';
}

const COR_GRAVIDADE = { alta: 'neg', media: 'warn', baixa: 'sub' };
const PESO_GRAVIDADE = { alta: 3, media: 2, baixa: 1 };
const COR_DIRECAO = { sobe: 'pos', desce: 'neg', neutro: 'sub' };

function maiuscula(s) {
  s = String(s || '');
  return s.charAt(0).toUpperCase() + s.slice(1);
}

// Período real da comparação (a base é o retrato mais perto de 24h atrás):
// "em 24h" quase sempre; "em 6h" no começo do histórico; "desde 13/11 14:05"
// quando o painel ficou dias sem ser aberto.
function periodoReal(base, agora) {
  if (!base) return null;
  const h = (agora - base.data) / 3600000;
  if (h >= 20 && h <= 30) return { curto: 'em 24h', longo: 'Em 24 horas' };
  if (h < 20) {
    const n = Math.max(1, Math.round(h));
    return { curto: 'em ' + n + 'h', longo: 'Em ' + n + (n === 1 ? ' hora' : ' horas') };
  }
  const q = quando(base.data, agora);
  return { curto: 'desde ' + q, longo: 'Desde ' + q };
}

// Alertas de encontrarRiscos por uaid, do mais grave para o mais leve.
// As quedas de value/RAP ganham o período ("value caiu 6,3% em 24h").
function alertasPorUaid(riscos, per) {
  const m = {};
  for (const r of riscos) {
    m[r.item.uaid] = r.motivos
      .map((x) => Object.assign({}, x, { texto: x.texto + (x.queda && per ? ' ' + per.curto : '') }))
      .sort((x, y) => PESO_GRAVIDADE[y.grav] - PESO_GRAVIDADE[x.grav]);
  }
  return m;
}

// v6.3: sinal só para o alerta que não aparece em outro lugar da linha
// (Projected e RAP longe do value). Queda fica na seta; demanda e tendência,
// na linha de baixo. Todos continuam na tela do item ("Alertas").
// v7.9 (auditoria PF-3): as pílulas de texto cobriam a foto; viraram um selo
// "!" no canto (vermelho no alerta grave, laranja no médio). A palavra fica na
// tela do item, e o selo diz o texto para o leitor de tela.
function etiqueta(motivos) {
  const p = (motivos || []).filter((x) => x.pilula);
  if (!p.length) return '';
  const grave = p.some((x) => x.grav === 'alta');
  return cartao.ic('alerta', grave ? 'neg' : 'warn', 20, p.map((x) => maiuscula(x.texto)).join(', '));
}


// v7.0 (Vitrine): extras do item que não têm outro lugar no cartão (o hold
// fica na foto; "projected" e RAP longe do value viram etiqueta na foto).
function extrasItem(i) {
  const x = [];
  if (i.serial) x.push('#' + i.serial);
  if (i.hyped) x.push('hyped');
  if (i.rare) x.push('rare');
  // v6.14.1: "sem value" saiu. O "—" no lugar do value já diz isso.
  if (i.semRolimons) x.push("fora do Rolimon's");
  return x.join(' · ');
}

// v7.0: linha pequena do item. v7.5.7: só "Demanda · extras"; o Best (v7.5) e
// as vendas/dia (v7.5.7) foram para as linhas de baixo do cartão.
function textoDt(demT, demC, ex) {
  const p = [];
  if (demT) p.push('<span class="' + esc(demC) + '">' + esc(demT) + '</span>');
  if (ex) p.push(esc(ex));
  return p.join(' · ');
}

// v7.5.8 (protótipo V2, linhas finas): uma linha do cartão, alinhada à
// esquerda: rótulo pequeno (opcional; as vendas não têm) e o número logo depois.
// "cls" vai na linha; "numCls" no número.
function faixa(cls, rot, num, numCls) {
  return '<span class="tf ' + cls + '">' + (rot ? '<span class="rp">' + rot + '</span>' : '') + '<span class="num' + (numCls ? ' ' + numCls : '') + '">' + num + '</span></span>';
}

// v7.5 (protótipo D2, roxo): Best Price. Fica roxo e com ▲ só quando está ACIMA
// do RAP (o item está sendo vendido mais caro: vale esperar o RAP subir); abaixo
// ou igual, fica cinza. v7.5.7: sem Best guardado, a linha mostra "—" (a página
// troca quando ele chega, no montarDt).
function bestHtml(b, tb, rap, ph) {
  // v8.22 (GL-4): "…" = ainda buscando; "—" = não tem dado.
  if (b == null || !tb) return faixa('li-b', 'Best', ph || '…', 'sem');
  const acima = b > rap;
  return faixa('li-b' + (acima ? ' on' : ''), 'Best', esc(tb) + (acima ? ' ▲' : ''));
}


// Um cartão da Vitrine do Perfil (v7.5.2, protótipo I1: a Vitrine de 2 colunas
// da v7.2 de volta). Foto em cima, com as etiquetas (hold, alertas) sobre ela;
// embaixo, o nome, "demanda · extras" e (v7.5.8, protótipo V2) 4 linhas
// separadas por linhas finas: vendas/dia, RAP (lilás; ele sempre existe),
// Value e Best.
// A classe .grupo faz cada tema pintar o cartão (moldura, borda, cantos).
// "motivos" são os alertas do item; "vari" a variação em 24h; "ln" (v6.11) as
// vendas/dia e o Best Price guardados (cartao.linha) ou null.
// v7.9: G = régua de giro (cartao.parametrosGiro): as vendas/dia ganham a
// mesma cor dos Anúncios (verde gira, vermelho trava, cinza o meio).
// v8.7.0: "selo" = texto do disparo ("▲ 52% RAP") ou vazio; o cartão fica
// levemente verde.
// v8.9.0 (protótipo M1): grade de 3 colunas. Foto quadrada com o cadeado e a
// variação de 24 h por cima; nome; RAP grande; Vendas | Best em duas
// mini-colunas; Value só se existir; linha "libera em"/"tem há".
function linhaItem(i, miniatura, motivos, ln, G, selo) {
  const demT = i.demanda >= 0 ? a.demandaCurta(i.demanda) : '';
  const demC = i.demanda >= 0 ? corDemanda(i.demanda) : '';
  const vt = ln && ln.tv ? ln.tv : '';
  const vc = ln && ln.tv ? cartao.classeGiro(ln.v, i.valorEfetivo, G) : '';
  const ex = extrasItem(i);
  const dt = textoDt(demT, demC, ex);
  const tag = etiqueta(motivos);
  const img = miniatura
    ? '<img class="thumb" src="' + esc(miniatura) + '" alt="">'
    : '<span class="thumb"></span>';
  // v7.9 (PF-3): hold = cadeado no canto (a foto já fica apagada). v8.8.0: lilás.
  const tags = (i.hold ? cartao.ic('cadeado', 'hold', 20, 'Em hold') : '') + tag;
  // v8.9.0 (protótipo M1): o selo do disparo de RAP fica no lugar da variação
  // de 24 h, no canto de baixo da foto (são a mesma subida: não repete o ▲);
  // v8.18.3: os outros disparos (value, projected, demanda) não têm mais pílula no cartão.
  const seloRap = selo && /RAP/.test(selo);
  const seloHtml = selo ? '<span class="vit-up">' + esc(selo) + '</span>' : '';
  // Item de 1 milhão ou mais: letra menor, para o número inteiro caber no cartão.
  const mi = Math.max(i.rap || 0, i.value || 0, (ln && ln.b) || 0) >= 1000000;
  return (
    '<div class="item grupo vit' + (mi ? ' vit-mi' : '') + (i.hold ? ' h' : '') + (selo ? ' up' : '') + (seloRap ? ' up-rap' : '') + '" data-uaid="' + esc(i.uaid) + '" data-asset="' + esc(i.assetId) + '" data-titulo="' + esc(i.nome) +
    '" role="button" tabindex="0" aria-label="' + esc(i.nome + ', RAP ' + a.fmtNum(i.rap)) +
    '" data-value="' + i.valorEfetivo + '" data-rap="' + i.rap +
    '" data-vendas="' + (ln && ln.v != null ? ln.v : -1) +
    // v7.5.4 (Ordem): data-v é o value real (vazio = sem value; o data-value
    // usa o RAP no lugar, e o item sem value precisa ir para o fim).
    '" data-v="' + (i.value != null ? i.value : '') +
    '" data-dt-dem="' + esc(demT) + '" data-dt-dc="' + esc(demC) + '" data-dt-ex="' + esc(ex) + '">' +
    // v8.9.0 (M1): foto quadrada; cadeado/alerta em cima à esquerda e a
    // variação de 24 h (.vit-24, preenchida pelos Anúncios na página) embaixo à direita.
    '<span class="vit-ft">' + img +
    (tags ? '<span class="vit-tags">' + tags + '</span>' : '') +
    (seloRap ? seloHtml : '<span class="vit-24"></span>') +
    '</span>' +
    '<span class="vit-in"><span class="nome">' + esc(i.nome) + '</span>' +
    '<span class="dt' + (dt ? '' : ' oculto') + '">' + dt + '</span>' +
    // RAP grande, sem rótulo (é sempre o primeiro número do cartão).
    '<span class="li-r vit-rap">' + a.fmtNum(i.rap) + '</span>' +
    // Mini-tabela: Vendas (com /dia e a cor da régua de giro) | Best, com
    // linha fina. "—" até os números chegarem pela fila (montarDt na página).
    '<span class="vit-tb">' +
    (vt ? faixa('li-vd', 'Vendas', esc(vt), esc(vc)) : faixa('li-vd', 'Vendas', ln ? '—' : '…', 'sem')) +
    bestHtml(ln ? ln.b : null, ln ? ln.tb : null, i.rap, ln ? '—' : '…') +
    '</span>' +
    // Value só quando o item tem value.
    (i.value != null ? faixa('li-v', 'Value', a.fmtNum(i.value)) : '') +
    // Lugares fixos (vazios até a página preencher): "libera em"/"tem há"
    // (chegada.js) e o risco (Anúncios). Vazios não aparecem (CSS :empty).
    '<span class="vit-ch"></span><span class="vit-cs"></span>' +
    '</span></div>'
  );
}

// Texto de uma mudança no menu: "Value subiu 6,8% (25.749 → 27.500)".
function textoMudanca(y) {
  if (y.campo === 'value' || y.campo === 'rap') {
    return (y.campo === 'value' ? 'Value ' : 'RAP ') + (y.pct > 0 ? 'subiu ' : 'caiu ') + a.fmtPct(Math.abs(y.pct)) +
      ' (' + a.fmtNum(y.antes) + ' → ' + a.fmtNum(y.depois) + ')';
  }
  return y.texto;
}

// Dados do menu de cada item: a = alertas [texto, cor]; m = mudanças em 24h [texto, cor].
function dadosDoMenu(alertas, c) {
  const m = {};
  const pegar = (uaid) => (m[uaid] = m[uaid] || { a: [], m: [] });
  for (const uaid of Object.keys(alertas)) {
    // v6.3: queda de preço fica só em "Mudanças" (com antes → depois).
    pegar(uaid).a = alertas[uaid].filter((x) => !x.queda).map((x) => [maiuscula(x.texto), COR_GRAVIDADE[x.grav]]);
  }
  for (const x of c.mudancas || []) {
    pegar(x.item.uaid).m = x.mudancas.map((y) => [textoMudanca(y), COR_DIRECAO[y.dir]]);
  }
  return m;
}

// Hora curta ("13:35"); com a data na frente quando não for o mesmo dia.
function quando(ms, agora) {
  const x = new Date(ms);
  const y = new Date(agora);
  const mesmoDia = x.getFullYear() === y.getFullYear() && x.getMonth() === y.getMonth() && x.getDate() === y.getDate();
  return mesmoDia ? a.fmtData(ms).slice(6) : a.fmtData(ms);
}

// Variação de um total na faixa: "▲ 2,1% em 24h".
function varTotal(v, per) {
  // Sem histórico (conta/celular novo) não mostra nada.
  if (!per || !v || v.pct == null) return '';
  // v8.22 (GL-2): formato único (analise.fmtVar); abaixo de 0,05% = "estável".
  if (!a.fmtVar(v.pct)) return '<span class="f-var">estável ' + esc(per.curto) + '</span>';
  const s = v.pct > 0 ? '▲ ' : v.pct < 0 ? '▼ ' : '';
  // v7.5: f-sobe/f-desce só ganham cor no OLED (nos outros temas o herói tem fundo colorido).
  const c = v.pct > 0 ? ' f-sobe' : v.pct < 0 ? ' f-desce' : '';
  return '<span class="f-var' + c + '">' + s + a.fmtPct(Math.abs(v.pct)) + ' ' + esc(per.curto) + '</span>';
}

module.exports = { esc, periodoReal, alertasPorUaid, linhaItem, dadosDoMenu, varTotal, quando };
