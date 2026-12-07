// Página do painel (v4): visual profissional, tema claro/escuro seguindo o iPhone.
// Três abas: Inventário, Avaliar trade (módulo avaliador) e Anúncios (módulo anuncios).
// v5.1: no Inventário a lista vem logo depois de uma faixa compacta de totais;
// alertas e mudanças aparecem na linha de cada item (etiqueta e setas) e no menu do item.
// v5.2: alternador de conta no topo (a conta 2 troca Inventário e Anúncios, em vinho)
// e menu ⋯ (trocar/remover a conta 2; Temas e Ajuda entram aqui depois).
// v5.3: temas no menu ⋯ (Clássicos e Estéticos). v5.3.1: 13 temas, escolha
// gravada no arquivo de ajustes do Scriptable pela ponte (PONTE + 'tema?t=').
// v5.4: tela de Ajuda (módulo ajuda) no menu ⋯ e links "Ver na Ajuda" nas abas.
// v6.1: diário de trades (módulo diario) no Inventário da conta principal:
// perguntas "Você fez esta trade?" no topo e a seção com o lucro no fim.
// v6.4: tudo de tema foi para o módulo temas (13 temas + 6 Temáticos).
// v6.13 (Etapa 5): o diário saiu do fim do Inventário e virou uma tela própria
// (menu ⋯ > Diário de trades, só na conta principal); a pergunta segue no topo,
// compacta. As vendas/dia que chegam pela fila também vão para os Anúncios.
// v7.0 (redesign das telas, protótipos aprovados): barra de navegação presa
// embaixo (Inventário · Avaliar · Anúncios · Plano · Mais); o menu ⋯ virou o
// "Mais" em blocos, com o Diagnóstico dentro; o Inventário virou uma Vitrine de
// 2 colunas com um botão "Ordem" (Value, RAP, Vendas). Saíram a busca, o filtro
// "Com alerta" e os chips de ordem. Os 21 temas continuam iguais.
const a = require('analise');
const temas = require('temas');
const avaliador = require('avaliador');
const anuncios = require('anuncios');
const ajuda = require('ajuda');
const diario = require('diario');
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

function pct(antes, depois) {
  return antes ? ((depois - antes) / antes) * 100 : null;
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

// Variação % do value e do RAP do item contra o retrato base (24h).
function variacaoItem(i, base) {
  const p = base && base.itens ? base.itens[i.uaid] : null;
  if (!p) return null;
  return { v: pct(p.valorEfetivo, i.valorEfetivo), r: pct(p.rap, i.rap) };
}

// Seta pequena ao lado do número ("▲ 6,2%"), só a partir do limite de mudança.
function seta(p, lim) {
  if (p == null || Math.abs(p) < lim) return '';
  return '<small class="seta ' + (p > 0 ? 'pos' : 'neg') + '">' + (p > 0 ? '▲ ' : '▼ ') + a.fmtPct(Math.abs(p)) + '</small>';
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
function bestHtml(b, tb, rap) {
  if (b == null || !tb) return faixa('li-b', 'Best', '—', 'sem');
  const acima = b > rap;
  return faixa('li-b' + (acima ? ' on' : ''), 'Best', esc(tb) + (acima ? ' ▲' : ''));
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
function linhaItem(i, miniatura, motivos, vari, lim, ln, G) {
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
  const setaV = i.value != null ? seta(vari && vari.v, lim) : '';
  const setaR = seta(vari && vari.r, lim);
  // v7.9 (PF-3): hold = cadeado laranja no canto (a foto já fica apagada).
  const tags = (i.hold ? cartao.ic('cadeado', 'warn', 20, 'Em hold') : '') + tag;
  return (
    '<div class="item grupo vit' + (i.hold ? ' h' : '') + '" data-uaid="' + esc(i.uaid) + '" data-asset="' + esc(i.assetId) + '" data-titulo="' + esc(i.nome) +
    '" data-value="' + i.valorEfetivo + '" data-rap="' + i.rap +
    '" data-vendas="' + (ln && ln.v != null ? ln.v : -1) +
    // v7.5.4 (Ordem): data-v é o value real (vazio = sem value; o data-value
    // usa o RAP no lugar, e o item sem value precisa ir para o fim).
    '" data-v="' + (i.value != null ? i.value : '') +
    '" data-dt-dem="' + esc(demT) + '" data-dt-dc="' + esc(demC) + '" data-dt-ex="' + esc(ex) + '">' +
    '<span class="vit-ft">' + img +
    (tags ? '<span class="vit-tags">' + tags + '</span>' : '') +
    '</span>' +
    '<span class="vit-in"><span class="nome">' + esc(i.nome) + '</span>' +
    '<span class="dt' + (dt ? '' : ' oculto') + '">' + dt + '</span>' +
    // Vendas/dia sem rótulo, na cor de hoje (escala da demanda); "—" até chegar pela fila.
    // v8.0 (G1): com o rótulo "Vendas", como as outras linhas.
    (vt ? faixa('li-vd', 'Vendas', esc(vt), esc(vc)) : faixa('li-vd', 'Vendas', '—', 'sem')) +
    // v7.5.3: a seta com a % de 24h vem no fim do número.
    faixa('li-r', 'RAP', a.fmtNum(i.rap) + setaR) +
    // v7.5.2: "sem" (e não "vazio", que é a caixa cinza global de "Nenhum item.").
    (i.value != null ? faixa('li-v', 'Value', a.fmtNum(i.value) + setaV) : faixa('li-v sem', 'Value', '—')) +
    bestHtml(ln ? ln.b : null, ln ? ln.tb : null, i.rap) +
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
  if (!per || !v || v.pct == null) return '<span class="f-var vazio">—</span>';
  const s = v.pct > 0 ? '▲ ' : v.pct < 0 ? '▼ ' : '';
  // v7.5: f-sobe/f-desce só ganham cor no OLED (nos outros temas o herói tem fundo colorido).
  const c = v.pct > 0 ? ' f-sobe' : v.pct < 0 ? ' f-desce' : '';
  return '<span class="f-var' + c + '">' + s + a.fmtPct(Math.abs(v.pct)) + ' ' + esc(per.curto) + '</span>';
}

// v7.1: seletor dos temas escuros (as cores de upgrade/downgrade ficam mais claras neles).
const temasEscuros = temas.TEMAS.filter((t) => t.e === 'dark').map((t) => '[data-tema=' + t.id + ']').join(',');

// Paleta v4 (aprovada no protótipo L), agora em temas. Os nomes antigos (--cab,
// --linha, --link, --rotulo) ficam como apelidos para nada sem cor escapar.
const CSS_BASE = `
${temas.css()}
*{box-sizing:border-box}
html{background:var(--bg);-webkit-text-size-adjust:100%}
body{margin:0;min-height:100vh;color:var(--fg);font:16px/1.4 var(--f-ui);font-variant-numeric:tabular-nums;
  background:var(--body-fundo);
  padding:max(14px,env(safe-area-inset-top)) max(16px,env(safe-area-inset-right)) calc(96px + env(safe-area-inset-bottom)) max(16px,env(safe-area-inset-left))}
button{font:inherit;color:inherit}
.app{display:flex;flex-direction:column;gap:22px}
.aba{display:flex;flex-direction:column;gap:22px}
.oculto{display:none!important}
.pos{color:var(--pos)}.neg{color:var(--neg)}.warn{color:var(--warn)}.sub{color:var(--sub)}.acc{color:var(--acc-t)}
/* v7.9 (etapa 1.5, estilo S1): bolinha de cor cheia com o desenho por cima, na
   cor de contraste do tema. Cor = sentido para VOCÊ: pos verde (bom), neg
   vermelho (ruim), warn laranja (só risco e hold), cin cinza (neutro); sem cor
   = a cor do texto. Tamanhos: 16 (dentro de linha), 20 (chip, botão, selo) e
   24 (título de parte). Ícone sozinho só em ação universal ou selo explicado. */
.s1{flex:none;display:inline-grid;place-items:center;width:20px;height:20px;border-radius:50%;background:var(--fg);color:var(--bg);vertical-align:middle}
.s1.s16{width:16px;height:16px}.s1.s24{width:24px;height:24px}
.s1 svg{display:block;width:64%;height:64%;fill:none;stroke:currentColor;stroke-width:2.6;stroke-linecap:round;stroke-linejoin:round}
.s1.pos{background:var(--pos)}.s1.neg{background:var(--neg)}.s1.warn{background:var(--warn)}.s1.cin{background:var(--sub)}
.s1.pos,.s1.neg,.s1.warn,.s1.cin{color:var(--on-status)}

.topo{display:flex;align-items:baseline;justify-content:space-between;gap:12px}
h1{margin:0;font-family:var(--f-titulo);font-style:var(--t-estilo);font-stretch:var(--t-largura,100%);font-size:var(--t-tam);font-weight:var(--t-peso);line-height:1.1;letter-spacing:-.02em;text-shadow:var(--t-sombra)}
.user{color:var(--sub);font-size:15px}
.meta{margin:4px 0 0;color:var(--sub);font-size:13px}
/* v7.9: aviso de erro na cor do texto (o laranja ficou só para risco e hold). */
.aviso{margin:0;color:var(--fg);font-size:14px;font-weight:600;line-height:1.4}

.seg{display:flex;padding:3px;border-radius:12px;background:var(--card2)}
.seg button{flex:1;padding:9px 4px;border:0;border-radius:9px;background:none;color:var(--sub);font-size:15px;font-weight:600}
.seg button.on{background:var(--card);color:var(--fg);box-shadow:0 1px 3px rgba(0,0,0,.12)}
.seg.abas button{font-size:14px}
.seg.abas button.on{background:var(--acc-fundo);color:var(--on-acc);box-shadow:none}
.seg.peq button,.seg.mini button{font-size:14px;padding:7px 4px}

.chips{display:flex;flex-wrap:wrap;gap:6px}
.chip{padding:7px 13px;border:1px solid var(--borda);border-radius:999px;background:var(--card);color:var(--fg);font-size:14px;font-weight:500;-webkit-user-select:none;user-select:none}
.chip.on{color:var(--on-acc);background:var(--acc-fundo);border-color:var(--acc)}
.chip.filtro{border-style:dashed}
.chip.filtro.on{border-style:solid;background:var(--neg-bg);border-color:var(--neg);color:var(--neg)}
.btn{padding:11px 16px;border-radius:12px;border:0;background:var(--acc-fundo);color:var(--on-acc);font-size:15px;font-weight:600}
.btn.sec{background:var(--card);color:var(--acc-t);border:1px solid var(--borda)}
.btn:active,.chip:active{background:var(--acc-press);color:var(--on-acc)}
.btn:disabled{opacity:.45}

.faixa{padding:14px 16px 12px;border-radius:18px;background:var(--heroi);color:var(--on-heroi);border:1px solid var(--heroi-borda);box-shadow:var(--sombra);display:flex;flex-direction:column;gap:12px}
.f-tot{display:grid;grid-template-columns:1fr 1fr;gap:14px}
.f-col{display:flex;flex-direction:column;gap:3px;min-width:0}
.f-col+.f-col{padding-left:14px;border-left:1px solid var(--heroi-linha)}
.f-rot{font-size:12px;font-weight:600;opacity:.8;text-transform:uppercase;letter-spacing:.06em}
.f-num{font-size:30px;font-weight:800;line-height:1.1;letter-spacing:-.02em}
.f-var{font-size:13px;font-weight:600;opacity:.92}
.f-var.vazio{font-weight:500;opacity:.7}
.f-pe{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;padding-top:10px;border-top:1px solid var(--heroi-linha)}
.f-dir{display:flex;align-items:center;gap:8px}
.f-info{font-size:13px;opacity:.85}
.f-alerta{flex:none;width:18px;height:18px;padding:0;border:0;border-radius:50%;background:rgba(255,255,255,.16);color:var(--heroi-aviso);font-size:11px;font-weight:700;line-height:18px;text-align:center}
.f-aviso{display:flex;flex-direction:column;gap:6px;padding:8px 10px;border-radius:10px;background:rgba(255,255,255,.12);font-size:13px;line-height:1.35}
.f-aviso p{margin:0}
.ferramentas{display:flex;flex-direction:column;gap:10px}

.secao{display:flex;flex-direction:column;gap:10px}
.secao>h2,details.bloco>summary{display:flex;align-items:center;gap:8px;margin:0;font-family:var(--f-titulo);font-style:var(--t-estilo);font-size:20px;font-weight:var(--t-peso);line-height:1.2;letter-spacing:-.01em}
.cont{min-width:24px;padding:3px 8px;border-radius:999px;font-size:13px;font-weight:600;line-height:1.2;text-align:center;background:var(--card2);color:var(--sub)}
.cont:empty{display:none}
.cont.neg{background:var(--neg-bg);color:var(--neg)}
.cont.warn{background:var(--warn-bg);color:var(--warn)}
.cont.pos{background:var(--pos-bg);color:var(--pos)}

.grupo{margin:0;padding:0;list-style:none;border-radius:16px;background:var(--card);border:1px solid var(--card-borda);box-shadow:var(--sombra);overflow:hidden}
.grupo>li+li{border-top:1px solid var(--borda)}
.grupo li{display:flex;gap:12px;align-items:flex-start;padding:13px 16px;font-size:15px}
.grupo li.sub{display:block}
.grupo b{font-weight:600}
.txt{min-width:0}
.marca{flex:none;width:24px;height:24px;border-radius:50%;display:grid;place-items:center;font-size:12px;font-weight:700;background:var(--card2);color:var(--sub)}
.marca.neg{background:var(--neg-bg);color:var(--neg)}
.marca.warn{background:var(--warn-bg);color:var(--warn)}
.marca.pos{background:var(--pos-bg);color:var(--pos)}
.vazio{margin:0;padding:14px 16px;border-radius:16px;background:var(--card);color:var(--sub);font-size:15px}
.nota{margin:0;font-size:13px;color:var(--sub)}

input[type=search]{width:100%;font:inherit;padding:12px 14px;border:1px solid var(--borda);border-radius:12px;background:var(--card);color:var(--fg);-webkit-appearance:none}
input[type=search]::placeholder{color:var(--sub)}

.item{display:flex;align-items:center;gap:12px;padding:12px 16px;-webkit-tap-highlight-color:transparent}
.item:active{background:var(--card2)}
.thumb{flex:none;width:46px;height:46px;border-radius:12px;background:var(--card2);object-fit:cover;display:block}
.item-txt{flex:1;min-width:0;display:flex;flex-direction:column;gap:3px}
.nome{font-size:16px;font-weight:600;line-height:1.25;overflow-wrap:anywhere}
.det{font-size:13px;color:var(--sub);display:flex;flex-wrap:wrap;align-items:center;gap:4px 6px}
.tag{display:inline-flex;align-items:center;padding:2px 8px;border-radius:999px;font-size:12px;font-weight:700;line-height:1.35;white-space:nowrap}
.tag.neg{background:var(--neg-bg);color:var(--neg)}
.tag.warn{background:var(--warn-bg);color:var(--warn)}
.tag.sub{background:var(--card2);color:var(--sub)}
.det .tag{white-space:normal;max-width:100%;border-radius:10px}
.det .tags{display:flex;flex-wrap:wrap;gap:4px;max-width:100%}
.item-num small.seta{font-weight:700}
.item-num small.seta.pos{color:var(--pos)}
.item-num small.seta.neg{color:var(--neg)}
.item-num{flex:none;display:flex;flex-direction:column;align-items:flex-end;gap:5px;text-align:right;white-space:nowrap}
.item-num .v{font-size:18px;font-weight:700;line-height:1}
.item-num .r{font-size:16px;font-weight:600;line-height:1;color:var(--rap)}
.item-num .b{font-size:14px;font-weight:600;line-height:1;color:var(--fg)}
.item-num small{margin-right:5px;font-size:13px;font-weight:500;color:var(--sub)}
.item-num .v small.tag{margin:0 0 0 5px}

/* v7.5: Perfil (protótipos A1 e D2). O topo é uma .faixa (cada tema pinta como
   pinta o herói). v7.5.2 (protótipo I1): os itens voltam à Vitrine de 2
   colunas, cada cartão um .grupo (cada tema pinta como pinta os cartões). */
.inv.aba{gap:14px}
/* v7.5.2 (protótipo T3, skin solta): sem caixa atrás da skin, só um brilho
   leve e elíptico no chão. A skin fica inteira e de pé, com 150px. */
.faixa.pf{display:grid;grid-template-columns:150px minmax(0,1fr);gap:12px;align-items:end}
.pf-palco{position:relative;align-self:end;display:flex;align-items:flex-end;justify-content:center;min-width:0}
.pf-palco::before{content:"";position:absolute;left:8%;right:8%;bottom:2px;height:26px;border-radius:50%;pointer-events:none;
  background:radial-gradient(closest-side,rgba(255,255,255,.16),transparent)}
/* A imagem da skin é quadrada (420x420), com os acessórios largos quase nas
   bordas: ocupa a largura da coluna, sem cortar nada. */
.pf-skin{position:relative;display:block;width:100%;height:auto;max-width:100%;aspect-ratio:1;object-fit:contain;filter:drop-shadow(0 8px 10px rgba(0,0,0,.3))}
/* Sem skin: a inicial no meio de um quadrado do mesmo tamanho. */
.pf-sem{position:relative;display:flex;align-items:center;justify-content:center;width:100%;aspect-ratio:1;font-size:44px;font-weight:800;opacity:.45}
.pf-info{display:flex;flex-direction:column;gap:9px;min-width:0}
.pf-quem{display:flex;flex-direction:column;align-items:flex-start;gap:6px;min-width:0}
.pf-nome{max-width:100%;font-size:19px;font-weight:800;letter-spacing:-.01em;line-height:1.15;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.pf-trocar{font-size:12.5px}
.pf-trocar .av{width:20px;height:20px;font-size:11px}
.pf-num{display:flex;flex-direction:column;gap:1px;min-width:0}
/* v7.5.1: o RAP é o número grande (em cima); o Value vem embaixo, menor. */
.pf .f-num{font-size:28px;overflow-wrap:anywhere}
.pf .f-num.pf-val{font-size:21px}
.pf-pe{padding-top:9px;border-top:1px solid var(--heroi-linha);font-size:12.5px;font-weight:600;opacity:.92}
.pf-hold{color:var(--heroi-aviso)}
/* OLED (o tema do Rafael, igual ao protótipo): RAP lilás, 24h verde/rosa. */
[data-tema=oled] .pf .pf-rap{color:var(--rap)}
[data-tema=oled] .pf .f-sobe{color:var(--pos);opacity:1}
[data-tema=oled] .pf .f-desce{color:var(--neg);opacity:1}
[data-tema=oled] .pf-hold{color:var(--warn)}
[data-tema=oled] .pf-palco::before{background:radial-gradient(closest-side,rgba(255,255,255,.2),transparent)}
/* No Perfil o "Trocar conta" fica no cartão: o chip do cabeçalho some só aqui. */
body:not([data-aba]) .cab .chip-conta,body[data-aba=inv] .cab .chip-conta{display:none}
/* v8.0.2 (H3): nos Anúncios o cabeçalho (título grande) sai; o chip da conta
   fica na linha da busca da própria aba. */
body.an-h3 .cab{display:none}

.inv-barra{display:flex;align-items:center;gap:10px}
/* v7.5.6: a Ordem são 2 botões na tela, "Por RAP" e "Por value". O ativo fica
   aceso (.chip.on de cada tema) e mostra a seta: ↓ maior primeiro, ↑ menor. */
.inv-ord{display:flex;gap:8px;min-width:0}
.chip.inv-o{display:inline-flex;align-items:center;gap:5px;padding:9px 14px;font-weight:600;white-space:nowrap}
.chip.inv-o.on{font-weight:800}
.chip.inv-o .o-seta{font-weight:800}
/* v7.9 (auditoria PF-1): o "!" laranja virou ícone + palavra, em cinza (aviso
   informativo: dados guardados, fonte que não respondeu; não é risco). */
.inv-barra .f-alerta{flex:none;margin-left:auto;display:inline-flex;align-items:center;gap:6px;width:auto;height:auto;min-height:34px;padding:5px 12px 5px 7px;border:1px solid var(--borda);border-radius:999px;background:none;color:var(--sub);font-size:13px;font-weight:600;line-height:1.2;text-align:left}
.inv-avisos{display:flex;flex-direction:column;gap:6px;padding:10px 12px;border-radius:12px;background:var(--card2);color:var(--fg);font-size:13px;line-height:1.35}
.inv-avisos p{margin:0}

/* v7.5.2 (I1): a Vitrine de 2 colunas da v7.2 de volta. Foto em cima (com as
   etiquetas sobre ela); embaixo, nome, demanda · vendas e RAP, Value e Best. */
.inv-lista{display:grid;grid-template-columns:1fr 1fr;gap:9px}
.inv-lista .item.vit{display:flex;flex-direction:column;align-items:stretch;gap:0;padding:0;text-align:left;min-width:0}
.inv-lista .item.vit:active{background:var(--card)}
/* v7.2: quadro da foto baixo; a foto do Roblox é ampliada para a sobra em
   volta sumir (o item fica do mesmo tamanho). */
.vit-ft{position:relative;display:block;aspect-ratio:1.6;padding:0;overflow:hidden;background:radial-gradient(75% 70% at 50% 45%,rgba(255,255,255,.16),transparent 72%),var(--card2)}
.vit-ft .thumb{width:100%;height:100%;border-radius:0;background:none;object-fit:contain;transform:scale(1.42)}
.vit.h .vit-ft .thumb{opacity:.5;filter:saturate(.45)}
.vit-tags{position:absolute;left:8px;top:8px;right:8px;z-index:1;display:flex;flex-wrap:wrap;gap:4px}
.vit-tags .tags{display:contents}
.vit-tags .tag{white-space:normal;border-radius:10px}
/* v7.9 (PF-3): selos S1 no canto da foto (cadeado do hold, "!" do alerta). */
.vit-tags .s1{box-shadow:0 0 0 2px var(--card)}
/* v7.5.8 (protótipo V2, linhas finas): cada informação numa linha da largura
   toda do cartão, com uma linha fina em cima; tudo alinhado à esquerda. */
/* v7.5.9: o nome e a linha cinza ficam no meio do espaço deles (6px em cima e
   embaixo); em cada linha, rótulo, número e seta ficam centralizados na altura,
   com o mesmo espaço em cima e embaixo. */
.vit-in{display:flex;flex-direction:column;align-items:flex-start;gap:0;padding:6px 10px 4px;min-width:0}
.vit .nome{max-width:100%;font-size:13.5px;font-weight:700;line-height:1.2;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.vit .dt{padding-top:2px;font-size:11.5px;color:var(--sub);line-height:1.35}
.vit-in>.li-vd{margin-top:6px}
.vit-in>.tf{display:flex;align-items:center;gap:4px;flex-wrap:wrap;width:calc(100% + 20px);margin-left:-10px;margin-right:-10px;padding:6px 10px;border-top:1px solid var(--borda);font-size:13px;font-weight:700;line-height:1.2}
.tf .num{display:flex;align-items:center;gap:4px;white-space:nowrap}
/* v7.9 (auditoria GL-8): nada abaixo de 11px. */
.tf .rp{font-size:11px;font-weight:700;letter-spacing:.03em;text-transform:uppercase;color:var(--sub);white-space:nowrap}
.tf.sem,.tf .sem{color:var(--sub)}
.tf small.seta{font-size:11px;font-weight:700;white-space:nowrap}
.tf.li-vd{font-size:11.5px;font-weight:600;color:var(--sub)}
.tf.li-r{font-size:19px;font-weight:800;line-height:1;color:var(--rap)}
/* v7.5 (D2): Best roxo e com ▲ só quando está acima do RAP; senão, cinza. */
.tf.li-b{font-size:12.5px;color:var(--sub)}
.tf.li-b.on{color:var(--best);font-weight:800}
.tf.li-b.on .rp{color:var(--best)}
/* Realce da Ordem (V2): a linha do campo ativo (RAP ou Value) ganha um fundo
   leve neutro. v7.5.9: a seta da direção fica só nos botões "Por RAP ↓". */
:root{--realce:rgba(0,0,0,.06)}
@media (prefers-color-scheme: dark){:root:not([data-tema]){--realce:rgba(255,255,255,.09)}}
${temasEscuros}{--realce:rgba(255,255,255,.09)}
.inv-lista[data-campo=rap] .tf.li-r,.inv-lista[data-campo=value] .tf.li-v{background:var(--realce)}
@media (prefers-reduced-motion: no-preference){
  .inv-lista.pisca[data-campo=rap] .tf.li-r,.inv-lista.pisca[data-campo=value] .tf.li-v{animation:thRealce .6s ease-out}
}
@keyframes thRealce{0%{filter:brightness(1.6)}100%{filter:none}}
:root{--best:#7c3aed}
@media (prefers-color-scheme: dark){:root:not([data-tema]){--best:#c084fc}}
${temasEscuros}{--best:#c084fc}

/* v7.0: barra de navegação presa embaixo. O .seg.abas de dentro é o mesmo de
   antes, então cada tema continua pintando o botão da tela atual. */
.barra{position:fixed;left:0;right:0;bottom:0;z-index:20;padding:6px max(8px,env(safe-area-inset-right)) max(8px,env(safe-area-inset-bottom)) max(8px,env(safe-area-inset-left));background:var(--folha);border-top:1px solid var(--borda);box-shadow:0 -4px 18px rgba(0,0,0,.12)}
.barra .seg.abas{display:grid;grid-auto-flow:column;grid-auto-columns:1fr;gap:2px;padding:3px}
.barra .seg.abas button{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;min-width:0;padding:7px 2px 6px;font-size:11.5px;font-weight:700;line-height:1.1;letter-spacing:0;color:var(--sub);-webkit-tap-highlight-color:transparent}
.barra .seg.abas button svg{display:block;width:24px;height:24px;fill:currentColor}
.barra .seg.abas button.on{color:var(--on-acc)}
/* v7.5.1: nos temas em que o botão ativo não tem fundo (OLED e Noir), a regra
   de cima deixava ícone e texto pretos sobre preto. Aqui eles voltam claros. */
[data-tema=oled] .barra .seg.abas button.on,[data-tema=noir] .barra .seg.abas button.on{color:var(--acc-t)}
.fundo{z-index:30}
.folha,.an-fl,.folha-busca{z-index:31}

/* v7.1 (protótipo de ajustes, opção A): as fotos dos itens ficam soltas, só com
   uma sombra leve. Os temas põem moldura, recorte e animação na miniatura
   pequena (.thumb); nas fotos grandes das telas novas isso sai. */
:is(.vit-ft,.an-fts,.an-fila,.av-tile,.pz-mi,.pz-al,.dd-fts,.dt-l,.ti-topo) .thumb{box-shadow:none!important;border:0!important;border-radius:0!important;clip-path:none!important;animation:none!important;outline:0!important;background:none!important;object-fit:contain;filter:drop-shadow(0 6px 8px rgba(0,0,0,.25))}
/* v7.1: cores da forma da trade (do seu lado): upgrade roxo, downgrade laranja. */
:root{--c-up:#7c3aed;--c-down:#d9620b}
@media (prefers-color-scheme: dark){:root:not([data-tema]){--c-up:#b794ff;--c-down:#ff9f5a}}
${temasEscuros}{--c-up:#b794ff;--c-down:#ff9f5a}
.f-up{color:var(--c-up)}.f-down{color:var(--c-down)}

/* v7.0: menu "Mais" em blocos grandes + Diagnóstico. */
.blocos{display:grid;grid-template-columns:1fr 1fr;gap:8px;padding:12px}
.folha .blocos button{display:flex;flex-direction:column;align-items:flex-start;gap:6px;width:auto;min-height:104px;padding:14px 13px;border:0;border-radius:var(--r-card,16px);background:var(--card2);color:var(--fg);text-align:left;font-size:15px;-webkit-tap-highlight-color:transparent}
.folha .blocos button:active{background:var(--borda)}
.blocos .ic{flex:none;width:38px;height:38px;border-radius:50%;display:grid;place-items:center;background:var(--acc-fundo);color:var(--on-acc);font-size:18px;font-weight:700;box-shadow:var(--btn-sombra,none)}
.blocos .ic .ic-s{width:22px;height:22px;fill:none;stroke:currentColor;stroke-width:2.4;stroke-linecap:round;stroke-linejoin:round}
/* v7.9 (MA-1): o Diagnóstico é uma linha pequena no fim (ferramenta de suporte). */
.folha .op.dg-op{padding:12px 16px;font-size:14px;font-weight:600;color:var(--sub)}
.blocos b{font-size:16px;font-weight:800;line-height:1.2}
.blocos small{font-size:12.5px;font-weight:500;color:var(--sub);line-height:1.25}
.folha .blocos button.lg{grid-column:1/-1;flex-direction:row;align-items:center;gap:12px;min-height:0}
.blocos .lg .ic{background:var(--card);color:var(--sub);box-shadow:none}
/* v7.8: bloco "Alvos" (ícone da mira com a cor de destaque, como os de cima). */
.blocos .lg.al .ic{background:var(--acc-fundo);color:var(--on-acc);box-shadow:var(--btn-sombra,none)}
.blocos .ic .mira{width:24px;height:24px}
.blocos .lg span:last-child{display:flex;flex-direction:column;gap:2px}
.folha.dg{top:max(12px,env(safe-area-inset-top))}
.dg-in{padding:12px 16px;font-size:13px;color:var(--sub);text-align:left}
.folha .dg-in p{margin:0 0 8px;padding:0;border:0;text-align:left;font-size:13px;overflow-wrap:anywhere}

details.bloco>summary{list-style:none;padding:2px 0;-webkit-user-select:none;user-select:none;-webkit-tap-highlight-color:transparent}
details.bloco>summary::-webkit-details-marker{display:none}
details.bloco>summary::after{content:"\\203A";margin-left:auto;font-size:26px;font-weight:400;line-height:1;color:var(--sub);transition:transform .15s}
details.bloco[open]>summary::after{transform:rotate(90deg)}
details.bloco>.dentro{margin-top:10px;display:flex;flex-direction:column;gap:10px}

textarea{width:100%;height:240px;margin-top:8px;font:12px/1.4 ui-monospace,Menlo,monospace;background:var(--card);color:var(--fg);border:1px solid var(--borda);border-radius:12px;padding:10px}
footer{color:var(--sub);font-size:13px;text-align:center}

.fundo{position:fixed;top:0;left:0;right:0;bottom:0;background:rgba(0,0,0,.4)}
.folha{position:fixed;left:8px;right:8px;bottom:max(8px,env(safe-area-inset-bottom));background:var(--folha);border:1px solid var(--card-borda);border-radius:16px;overflow:hidden;box-shadow:0 8px 30px rgba(0,0,0,.25)}
.folha p{margin:0;padding:14px 16px;text-align:center;font-size:14px;color:var(--sub);border-bottom:1px solid var(--borda)}
.folha a,.folha button{display:block;width:100%;padding:16px;text-align:center;font:inherit;font-size:17px;font-weight:500;color:var(--acc-t);text-decoration:none;background:none;border:0;border-bottom:1px solid var(--borda)}
.folha .cancelar{font-weight:700;border-bottom:0}
.folha{max-height:85vh;overflow-y:auto}
.folha-bloco{padding:12px 16px;border-bottom:1px solid var(--borda);display:flex;flex-direction:column;gap:8px;text-align:left}
.folha-bloco h3{margin:0;font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:.06em;color:var(--sub)}
.motivo{display:flex;gap:10px;align-items:center;font-size:15px}

/* v5.2: topo com o menu ⋯, alternador de conta e a cor da conta 2 (vinho).
   A conta 2 só troca os tokens de destaque: todo o resto segue igual. */
.cab{display:flex;flex-wrap:wrap;align-items:flex-end;justify-content:space-between;gap:6px 10px}
/* v7.1: o título nunca passa da largura da tela; se ele e a conta não cabem
   juntos, a conta e a hora descem para a linha de baixo (à direita). */
.cab h1{min-width:0;max-width:100%;font-size:min(var(--t-tam),11vw);overflow-wrap:anywhere;padding-right:.08em}
.cab .meta{margin:0 0 0 auto;flex:none;display:flex;flex-direction:column;align-items:flex-end;gap:5px;font-size:12.5px;text-align:right}
.chip-conta{display:inline-flex;align-items:center;gap:6px;max-width:100%;padding:3px 10px 3px 3px;border:1px solid var(--borda);border-radius:999px;background:var(--card);color:var(--fg);font-size:13px;font-weight:600;-webkit-tap-highlight-color:transparent}
.chip-conta:active{background:var(--card2)}
.chip-conta .n{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.chip-conta .av{width:20px;height:20px;font-size:10px}
.chip-conta .tr{color:var(--sub);font-size:12px}
.faixa-conta .voltar{margin-left:auto;padding:0;border:0;background:none;color:var(--c2-t);font-size:13px;font-weight:700;text-decoration:underline}
.av{flex:none;width:22px;height:22px;border-radius:50%;display:grid;place-items:center;font-size:11px;font-weight:700;color:var(--on-acc);background:var(--acc-fundo)}
.av.c2{color:var(--c2-on);background:var(--c2-fundo)}
.faixa-conta{display:flex;align-items:center;gap:8px;padding:8px 12px;border-radius:12px;background:var(--c2-bg);color:var(--c2-t);font-size:13px;font-weight:600}
.c2-estado{display:flex;flex-direction:column;gap:10px}
.c2-estado .acoes{display:flex;gap:8px;flex-wrap:wrap}
.esq{height:56px;border-radius:14px;background:var(--card)}
.esq.alto{height:118px;border-radius:18px;background:var(--heroi);opacity:.35}
/* v5.3: as cores da conta 2 vêm do tema (--c2, --c2-fundo, --c2-t, --c2-bg, --c2-heroi...). */
body.c2ativa{--acc:var(--c2);--acc-fundo:var(--c2-fundo);--acc-press:var(--c2-press);--on-acc:var(--c2-on);--acc-t:var(--c2-t);--rap:var(--c2-t);--heroi:var(--c2-heroi);--heroi-borda:var(--c2-heroi-borda);--on-heroi:var(--c2-on-heroi);--dou-bg:var(--c2-bg)}
.folha .op{display:block;width:100%;padding:16px;text-align:center;font:inherit;font-size:17px;font-weight:500;color:var(--acc-t);background:none;border:0;border-bottom:1px solid var(--borda)}
.folha .op.perigo{color:var(--neg)}
.folha .op:disabled{color:var(--sub)}
.folha .op small{font-size:13px;font-weight:500}
.c2-form{display:flex;flex-direction:column;gap:12px;padding:18px 16px 16px;top:max(12px,env(safe-area-inset-top));bottom:auto}
.c2-form h3{margin:0;font-size:19px;font-weight:700}
.c2-form label{font-size:14px;color:var(--sub)}
.c2-form input{width:100%;font:inherit;padding:12px 14px;border:1px solid var(--borda);border-radius:12px;background:var(--bg);color:var(--fg);-webkit-appearance:none}
.c2-form .acoes{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.c2-form .erro{margin:0;padding:0;border:0;text-align:left;color:var(--neg);font-size:14px}
.c2-form .acoes .btn{display:block;width:100%;padding:12px 8px;border:0;border-radius:12px;background:var(--acc-fundo);color:var(--on-acc);font-size:16px;font-weight:600;text-align:center}
.c2-form .acoes .btn.sec{background:var(--card2);color:var(--acc-t)}
.c2-form .acoes .btn:disabled{opacity:.45}
#diag-conta2,#diag-hold,#diag-inv,#diag-donos{white-space:pre-wrap;overflow-wrap:anywhere}
`;

// v8.0 (redesign G1, escolhido em 02/12): a letra larga do Grifo (Archivo a 125%),
// linhas finas, o número decisivo grifado e, sem rótulos cinza em CAIXA ALTA,
// cada anúncio, item e seção numa peça com vão e um degrau neutro embaixo.
// Vem DEPOIS de todo o CSS dos módulos. Só usa as variáveis dos temas: cada um
// dos 21 continua pintando as peças do seu jeito (cor, cantos, moldura); o G1
// acrescenta o degrau, a tipografia e o grifo.
const PECAS = '.grupo,.an-grupo,.faixa,.av-proposta,.veredito,.dia-card,.dia-lucro,p.vazio,.folha .blocos button';
const CSS_G1 = `
/* Degrau: a cor da borda do tema (neutra em todos); no OLED, o cinza do G1. */
:root,[data-tema]{--degrau:var(--borda)}
[data-tema=oled]{--degrau:#2e2e34}
:is(${PECAS}){border-bottom-width:4px!important;border-bottom-style:solid!important;border-bottom-color:var(--degrau)!important}
/* Grifo: .gx = letra larga; .mk = o marca-texto (fundo na cor do sinal, letra no
   contraste do tema). Sem classe de cor, o grifo é neutro (texto sobre fundo). */
.gx{font-family:var(--f-grifo);font-stretch:125%;font-weight:800;letter-spacing:-.01em;line-height:1;font-variant-numeric:tabular-nums}
.mk{display:inline-block;padding:0 6px;border-radius:3px;background:var(--mk,var(--fg));color:var(--mk-fg,var(--bg));-webkit-box-decoration-break:clone;box-decoration-break:clone}
.mk.pos{--mk:var(--pos);--mk-fg:var(--on-status)}
.mk.neg{--mk:var(--neg);--mk-fg:var(--on-status)}
.mk.warn{--mk:var(--warn);--mk-fg:var(--on-status)}
.mk.rap{--mk:var(--rap);--mk-fg:var(--on-status)}
.mk.c{--mk:var(--c);--mk-fg:var(--on-status)}
/* Títulos de parte na letra do título do tema (Archivo larga nos temas sem fonte própria). */
.secao>h2,details.bloco>summary,.an-parte h2,.al-cab b{font-stretch:var(--t-largura,100%);font-weight:var(--t-peso)}
/* Rótulos: sem CAIXA ALTA nem espaçamento; cinza pequeno, em letra comum. */
.f-rot,.tf .rp,.folha-bloco h3,.an-tb>div>span,.an-dg small,.an-l3-h small,.an-cl-h,.an-ci .n i,.an-of small,
.av-tile .n i,.av-rapt .rot,.ti-nums small,.ti-graf small,.ct-c small,.ti-leg small,.ti-bloco h3,.dia-rot,.dia-heroi .rot small,
.aj-eb,.aj-exemplo,.aj-pas{text-transform:none!important;letter-spacing:0!important;font-weight:500}
.f-rot,.tf .rp,.an-l3-h small,.an-cl-h,.an-ci .n i,.an-of small,.av-tile .n i,.av-rapt .rot{font-size:12.5px}
/* Números grandes na letra larga. */
.f-num,.av-lado h3 b,.av-barra>b,.an-l3-h b,.an-of b{font-family:var(--f-grifo);font-stretch:125%;font-weight:800;letter-spacing:-.01em}
/* Barra de baixo (G1): linha fina em cima, sem sombra; o nome da tela na letra
   do Grifo. Cada tema continua pintando a tela atual; no OLED (o tema do G1) o
   nome da tela atual fica grifado em lilás. */
.barra{box-shadow:none}
.barra .seg.abas button{font-family:var(--f-grifo);font-weight:600;letter-spacing:0}
.barra .seg.abas button .lb{padding:1px 5px;border-radius:3px}
[data-tema=oled] .barra{background:#000;border-top-color:#232323}
[data-tema=oled] .barra .seg.abas{background:none}
[data-tema=oled] .barra .seg.abas button.on{box-shadow:none;background:none;color:var(--fg)}
[data-tema=oled] .barra .seg.abas button.on .lb{background:var(--rap);color:#000}
/* ===== Perfil (G1) ===== */
.inv.aba{gap:12px}
/* RAP total grifado: lilás no OLED (o G1); nos outros temas, um marca-texto
   na cor do próprio texto do topo (funciona sobre qualquer herói). */
.pf .f-num.pf-rap{font-size:30px}
.pf-mk{padding:0 5px;border-radius:3px;box-shadow:inset 0 -.34em 0 rgba(127,127,127,.28);box-shadow:inset 0 -.34em 0 color-mix(in srgb,currentColor 24%,transparent)}
[data-tema=oled] .pf-mk{background:var(--rap);color:#000;box-shadow:none}
[data-tema=oled] .pf .pf-rap{color:#000}
.pf-pe{border-top-width:1px}
/* Ordem (Por RAP / Por value): abas sublinhadas, sem caixa (vale em todos os temas). */
#aba-inv .inv-ord{gap:18px;padding:0 4px}
#aba-inv .chip.inv-o{padding:0 0 3px;border:0!important;border-radius:0!important;background:none!important;box-shadow:none!important;clip-path:none!important;animation:none!important;color:var(--sub);font-size:14px;font-weight:600;text-shadow:none}
#aba-inv .chip.inv-o::before,#aba-inv .chip.inv-o::after{content:none!important}
#aba-inv .chip.inv-o.on{color:var(--fg);box-shadow:inset 0 -2px 0 var(--fg)!important}
/* Cada item é uma peça (.grupo + degrau), com vão de 12px. */
.inv-lista{gap:12px}
.vit-ft{background:none}
.vit .nome{font-size:14.5px;font-weight:600}
.vit-in>.tf{justify-content:space-between;font-size:13px;font-weight:700}
.tf .rp{font-size:12.5px;font-weight:500;color:var(--sub)}
.tf.li-vd{font-size:13px;font-weight:700;color:var(--fg)}
.tf.li-r{font-size:13.5px;font-weight:800}
.tf.li-b,.tf.li-b.on{font-size:13px}
/* v8.0: linha do conselho (o que era do Plano): o conselho grifado na cor dele,
   a variação de 24h e o risco. Travado = hold (laranja, como o cadeado). */
.vit-cs{display:flex;flex-wrap:wrap;align-items:center;gap:5px 8px;width:calc(100% + 20px);margin:0 -10px;padding:7px 10px 5px;border-top:1px solid var(--borda);font-size:12px;font-weight:700;line-height:1.25}
.mk.cs{padding:1px 6px;font-size:12.5px;font-weight:800;white-space:nowrap}
.mk.cs.cs-trav{--mk:var(--warn);--mk-fg:var(--on-status)}
.mk.cs.cs-pass{--mk:var(--neg);--mk-fg:var(--on-status)}
.mk.cs.cs-desc{--mk:var(--c2-t);--mk-fg:var(--on-status)}
.mk.cs.cs-junt{--mk:var(--pos);--mk-fg:var(--on-status)}
/* Segurar: na cor do texto (grifo neutro). */
.mk.cs.cs-sg{--mk:var(--fg);--mk-fg:var(--bg)}
.cs-24{color:var(--sub);white-space:nowrap}
.cs-24.pos{color:var(--pos)}.cs-24.neg{color:var(--neg)}
.cs-rk{color:var(--warn)}
/* ===== Avaliar (G1) ===== */
/* A diferença na barra presa embaixo fica grifada na cor do veredito. */
.av-barra>b{padding:0 6px;border-radius:3px;background:var(--c);color:var(--on-status);font-size:26px;line-height:1.1}
.av-lado h3{font-size:13.5px;font-weight:600}
.av-lado h3 b{font-size:22px}
/* ===== Mais, Ajuda e Diagnóstico (G1) ===== */
#m-folha>p,#c-folha>p{padding:16px 16px 10px;text-align:left;border-bottom:0;color:var(--fg);font-family:var(--f-grifo);font-stretch:125%;font-weight:800;font-size:20px}
.folha .blocos{gap:12px}
.folha .blocos b{font-family:var(--f-grifo);font-stretch:112%;font-weight:800}
#d-folha>p{text-align:left;font-size:12.5px}
.aj-cab h2,.aj-tl-h b{font-stretch:var(--t-largura,100%)}
`;

// Bloco do Inventário de uma conta (faixa de totais, busca, chips e lista).
// v5.2: o mesmo bloco serve para a conta 2, montado no Scriptable e enviado
// pela ponte. Sem ids: o script da página liga cada bloco pelas classes.
// r = { itens, totais, riscos, comparacoes: { dia }, miniaturas, linhas, avisos, agora }.
// v6.11: linhas = { assetId: cartao.linha } (vendas/dia e Best guardados).
function inventario(r, cfg) {
  const t = r.totais;
  // v5.1: o Inventário compara sempre com 24h atrás (sem seletor de período).
  const d = r.comparacoes.dia;
  const per = periodoReal(d.base, r.agora);

  // Avisos gerais (cache, fonte que não respondeu...): "!" discreto na faixa; o toque mostra o texto.
  const temAvisos = r.avisos.length > 0;
  const avisos = r.avisos.map((x) => '<p>' + esc(x) + '</p>').join('');
  const emHold = r.itens.filter((i) => i.hold).length;

  const lim = cfg.LIMITE_MUDANCA_PCT;
  const alertas = alertasPorUaid(r.riscos, per);
  const lns = r.linhas || {};
  const G = cartao.parametrosGiro(cfg);
  const linhas = r.itens
    .map((i) => linhaItem(i, r.miniaturas[String(i.assetId)], alertas[i.uaid], variacaoItem(i, d.base), lim, lns[String(i.assetId)] || null, G))
    .join('');

  // v7.5 (Perfil, protótipo A1): a skin de corpo inteiro à esquerda; à direita,
  // o nome, "Trocar conta" (só com conta 2), RAP (grande, v7.5.1, com a variação
  // em 24h), Value (menor; v7.5.2: sem a variação) e
  // "N itens · N em hold". É uma .faixa, para cada tema pintar como pinta o herói.
  // Embaixo, o botão "Ordem" e o "!" dos avisos gerais.
  const u = r.usuario || {};
  const nome = u.nome || '';
  const skin = r.avatar
    ? '<img class="pf-skin" src="' + esc(r.avatar) + '" alt="">'
    : '<span class="pf-sem">' + esc(String(nome || '?').charAt(0).toUpperCase()) + '</span>';
  const holdTxt = emHold ? ' · <span class="pf-hold">' + emHold + ' em hold</span>' : '';
  const html = `<div class="faixa pf">
  <div class="pf-palco">${skin}</div>
  <div class="pf-info">
    <div class="pf-quem"><span class="pf-nome">${esc(nome)}</span><button type="button" class="chip-conta pf-trocar${r.conta2 ? '' : ' oculto'}"><span class="av">⇄</span>Trocar conta</button></div>
    <div class="pf-num"><span class="f-rot">RAP</span><span class="f-num pf-rap"><span class="pf-mk">${a.fmtNum(t.rap)}</span></span>${varTotal(d.var && d.var.rap, per)}</div>
    <div class="pf-num"><span class="f-rot">Value</span><span class="f-num pf-val">${a.fmtNum(t.value)}</span></div>
    <div class="pf-pe">${t.qtd + (t.qtd === 1 ? ' item' : ' itens')}${holdTxt}</div>
  </div>
</div>

<div class="inv-barra">
  <div class="inv-ord" role="group" aria-label="Ordem dos itens">
    <button type="button" class="chip inv-o on" data-campo="rap" aria-pressed="true">Por RAP<span class="o-seta">↓</span></button>
    <button type="button" class="chip inv-o" data-campo="value" aria-pressed="false">Por value<span class="o-seta"></span></button>
  </div>
  ${temAvisos ? '<button type="button" class="f-alerta" aria-expanded="false">' + cartao.ic('info', 'cin', 16) + (r.avisos.length === 1 ? '1 aviso' : r.avisos.length + ' avisos') + '</button>' : ''}
</div>
${temAvisos ? '<div class="inv-avisos f-aviso oculto">' + avisos + '</div>' : ''}

<div class="inv-lista${r.itens.length ? '' : ' oculto'}" data-campo="rap" data-dir="desc">${linhas}</div>
${r.itens.length ? '' : '<p class="vazio">Nenhum item.</p>'}
${ajuda.link('aj-sinais', 'O que significam as cores e os sinais?')}`;
  return { html, menu: dadosDoMenu(alertas, d), titulo: per ? per.longo : 'Mudanças' };
}

// Linha embaixo do título. v5.2.1: com conta 2, um chip pequeno com a conta
// ATUAL e ⇄ (um toque troca) + a hora; sem conta 2, só "Atualizado HH:MM".
// A conta 2 é adicionada pelo menu ⋯.
// v7.0: fica à direita do título, em coluna (chip da conta em cima, hora embaixo).
function linhaMeta(principal, c2, hora) {
  const ini = esc(String(principal || '?').charAt(0).toUpperCase());
  return (
    '<p class="meta">' +
    '<button type="button" class="chip-conta' + (c2 ? '' : ' oculto') + '" id="conta-chip" aria-label="Trocar de conta">' +
    '<span class="av" id="chip-ini">' + ini + '</span><span class="n" id="chip-nome">' + esc(principal) + '</span><span class="tr">⇄</span></button>' +
    '<span class="sub" id="meta-hora" data-hora="' + esc(hora) + '">Atualizado ' + esc(hora) + '</span></p>'
  );
}

// v7.0: ícones da barra de baixo (os mesmos dos protótipos).
const ICONES = {
  // v7.5: o Inventário virou "Perfil" (ícone de pessoa).
  inv: 'M12 3a4.5 4.5 0 110 9 4.5 4.5 0 010-9zM3.5 21c.6-4.6 4.2-7.5 8.5-7.5s7.9 2.9 8.5 7.5z',
  avaliar: 'M11 3h2v2l7 1.5v2L23 14h-8l3-5.5-5-1V19h4v2H7v-2h4V7.5l-5 1L9 14H1l3-5.5v-2L11 5z',
  anuncios: 'M4 9v6h4l9 5V4L8 9zM19 8.5a5 5 0 010 7z',
  mais: 'M5 10a2 2 0 110 4 2 2 0 010-4zM12 10a2 2 0 110 4 2 2 0 010-4zM19 10a2 2 0 110 4 2 2 0 010-4z'
};

// v7.9 (auditoria MA-1): os blocos do Mais usavam letras (✎ ⇄ ◐ ? i), cada uma
// com um peso; agora são desenhos da mesma família S1 (traço na cor do bloco).
function icBloco(nome) {
  const d = cartao.ICONES[nome];
  return d ? '<svg class="ic-s" viewBox="0 0 24 24" aria-hidden="true"><path d="' + d + '"/></svg>' : '';
}

function botaoBarra(id, nome, aba) {
  return '<button type="button"' + (aba ? ' data-aba="' + id + '"' : ' id="mais"') + (id === 'inv' ? ' class="on"' : '') + '>' +
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill-rule="evenodd" d="' + ICONES[id] + '"/></svg><span class="lb">' + nome + '</span></button>';
}

function barra() {
  // v7.1: ordem escolhida pelo Rafael (da direita para a esquerda, com o Inventário na ponta).
  // v8.0: o Plano saiu (4 abas). O lugar dele fica para a futura aba Catálogo
  // (a grade da barra se ajusta sozinha a 4 ou 5 botões).
  return '<div class="barra" id="barra"><nav class="seg abas" id="abas">' +
    botaoBarra('mais', 'Mais', false) + botaoBarra('avaliar', 'Avaliar', true) +
    botaoBarra('anuncios', 'Anúncios', true) + botaoBarra('inv', 'Perfil', true) +
    '</nav></div>';
}

function gerar(r, cfg) {
  const hora = quando(r.agora, r.agora);
  const av = r.avaliador || { erro: 'dados não preparados' };
  const inv = inventario(r, cfg);
  const menu = inv.menu;
  const tituloMud = inv.titulo;
  const dia = r.diario && r.diario.dados ? r.diario : null;

  return `<!doctype html>
<html lang="pt-BR"${r.tema ? ' data-tema="' + esc(r.tema) + '"' : ''}><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="color-scheme" content="light dark">
<title>Perfil</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@62..125,400..900&family=Montserrat:wght@400;500;600;700&display=swap">
<script>
// v5.3: aplica o tema salvo antes do primeiro desenho (sem piscar o tema errado).
// v5.3.1: o tema vem do arquivo de ajustes (TH_TEMA_ARQ); ao escolher, a página
// avisa o Scriptable pela ponte, que grava no arquivo. O localStorage fica só de reserva.
var TH_TEMAS = ${avaliador.serializar(temas.mapaTemas())};
var TH_PONTE_TEMA = ${avaliador.serializar(avaliador.PONTE + 'tema?t=')};
var TH_TEMA_ARQ = ${avaliador.serializar(r.tema || null)};
function thTema(id, salvar) {
  var t = TH_TEMAS[id];
  if (!t) return;
  document.documentElement.setAttribute('data-tema', id);
  var m = document.querySelector('meta[name="color-scheme"]');
  if (m) m.setAttribute('content', t.e);
  if (t.f && !document.getElementById('fonte-' + id)) {
    var l = document.createElement('link');
    l.id = 'fonte-' + id;
    l.rel = 'stylesheet';
    l.href = 'https://fonts.googleapis.com/css2?family=' + t.f + '&display=swap';
    document.head.appendChild(l);
  }
  if (salvar) {
    try { localStorage.setItem('tema', id); } catch (e) {}
    try {
      var f = document.createElement('iframe');
      f.style.display = 'none';
      f.src = TH_PONTE_TEMA + encodeURIComponent(id) + '&x=' + Date.now();
      document.body.appendChild(f);
      setTimeout(function(){ if (f.parentNode) f.parentNode.removeChild(f); }, 5000);
    } catch (e) {}
  }
}
try {
  var temaSalvo = TH_TEMA_ARQ;
  if (!temaSalvo) temaSalvo = localStorage.getItem('tema');
  if (temaSalvo) thTema(temaSalvo);
} catch (e) { if (TH_TEMA_ARQ) thTema(TH_TEMA_ARQ); }
</script>
<style>
${CSS_BASE}
${avaliador.css()}
${anuncios.css()}
${ajuda.css()}
${diario.css()}
${cartao.css()}
${CSS_G1}
</style></head><body>
${temas.ceu()}
<div class="app">

<div class="cab">
  <h1 id="titulo">Perfil</h1>${linhaMeta(r.usuario.nome, r.conta2, hora)}
</div>

<div class="faixa-conta oculto" id="faixa-conta"><span class="av c2" id="fc-ini"></span><span id="fc-txt"></span></div>
<div class="c2-estado oculto" id="c2-estado"></div>

<div id="aba-inv" class="aba">
<div class="inv aba" id="inv-1">
${dia ? diario.topo() : ''}
${inv.html}
</div>
<div class="inv aba oculto" id="inv-2"></div>
</div>

${avaliador.secao(cfg, av.base, av.erro)}
${anuncios.secao(cfg, av.erro ? 'os dados do avaliador não foram preparados (' + av.erro + ')' : null)}

</div>

${barra()}
${dia ? diario.tela() : ''}
${cartao.tela()}
<div id="m-fundo" class="fundo oculto"></div>
<div id="m-folha" class="folha oculto">
  <p>Mais</p>
  <div class="blocos">
    ${dia ? '<button type="button" id="m-diario"><span class="ic">' + icBloco('lapis') + '</span><b>Diário de trades</b><small id="m-dia-n">Lucro e trades</small></button>' : ''}
    <button type="button" id="m-conta2"><span class="ic">${icBloco('troca')}</span><b>Conta 2</b><small id="m-c2-sub">Adicionar outra conta</small></button>
    <button type="button" id="m-temas"><span class="ic">${icBloco('tema')}</span><b>Temas</b><small id="m-tema-sub">Agora: seguindo o iPhone</small></button>
    <button type="button" id="m-ajuda"><span class="ic">${icBloco('ajuda')}</span><b>Ajuda</b><small>Guia e perguntas rápidas</small></button>
    ${av.erro ? '' : '<button type="button" class="lg al" id="m-alvos"><span class="ic">' + cartao.MIRA + '</span><span><b>Alvos</b><small id="m-alvos-sub">Itens que você quer</small></span></button>'}
  </div>
  <button type="button" class="op dg-op" id="m-diag">Diagnóstico · v${esc(r.versao)}</button>
  <button type="button" class="op cancelar" id="m-cancelar">Fechar</button>
</div>
<div id="c-fundo" class="fundo oculto"></div>
<div id="c-folha" class="folha oculto">
  <p>Conta 2</p>
  <button type="button" class="op" id="m-trocar">Mudar a conta 2</button>
  <button type="button" class="op perigo" id="m-remover">Remover conta 2</button>
  <button type="button" class="op cancelar" id="c-cancelar">Fechar</button>
</div>
<div id="d-fundo" class="fundo oculto"></div>
<div id="d-folha" class="folha dg oculto">
  <p>Diagnóstico · v${esc(r.versao)} · ${esc(String(r.sha || '').slice(0, 7))} · dados: Rolimon's e Roblox · somente leitura</p>
  <button type="button" class="op" id="diag-copiar">Copiar diagnóstico</button>
  <div class="dg-in">
  <p id="diag-ponte"></p>
  <p id="diag-anuncios"></p>
  <p id="diag-cartao">Tela do item: nenhum item aberto ainda</p>
  <p id="diag-linhas">Linhas: a busca por trás começa uns segundos depois de abrir</p>
  <p id="diag-skin">Skin: ${esc((r.diag && r.diag.skin) || 'não buscada')}</p>
  <p id="diag-conta2">Conta 2: ${r.conta2 ? 'salva, ainda não aberta nesta abertura' : 'nenhuma'}</p>
  <p id="diag-diario">Diário: ${esc(r.diario && r.diario.erro ? 'erro ao montar (' + r.diario.erro + ')' : (r.diag && r.diag.diario) || '')}</p>
  <p id="diag-hold">Teste de hold: toque no botão abaixo para rodar (lê só o Roblox, somente leitura)</p>
  <button type="button" class="op" id="diag-hold-btn">Testar data do hold</button>
  <p id="diag-inv">Teste do inventário novo (Open Cloud): toque no botão abaixo (lê só o Roblox, somente leitura) · chave: ${r.chaveInv ? 'sim' : 'não'}</p>
  <input type="text" id="diag-inv-chave" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Chave Open Cloud (opcional; vazio e Gravar = apagar)">
  <button type="button" class="op" id="diag-inv-grava">Gravar chave</button>
  <button type="button" class="op" id="diag-inv-btn">Testar inventário novo</button>
  <p id="diag-donos">Teste dos donos do item: toque no botão abaixo (lê só Roblox e Rolimon's, somente leitura)</p>
  <button type="button" class="op" id="diag-donos-btn">Testar donos do item</button>
  <textarea readonly>${esc(JSON.stringify(r.diag, null, 2))}</textarea>
  </div>
  <button type="button" class="op cancelar" id="d-fechar">Fechar</button>
</div>
${temas.folhaTemas()}
<div id="f-fundo" class="fundo oculto"></div>
<form id="f-folha" class="folha c2-form oculto" autocomplete="off">
  <h3>Conta 2</h3>
  <label for="c2-campo">Username do Roblox da outra conta. Fica salvo só neste iPhone.</label>
  <input id="c2-campo" type="text" autocapitalize="none" autocorrect="off" spellcheck="false" maxlength="20" placeholder="username">
  <p class="erro oculto" id="c2-erro"></p>
  <div class="acoes"><button type="button" class="btn sec" id="c2-cancelar">Cancelar</button><button type="submit" class="btn" id="c2-salvar">Salvar</button></div>
</form>
${av.erro ? '' : avaliador.folhas() + anuncios.folha()}
${ajuda.secao(cfg, ICONES)}

<script>
// v7.9: régua de giro (a mesma dos Anúncios) para pintar as vendas/dia do Perfil.
${cartao.giroCor.toString()}
var TH_GIRO = ${avaliador.serializar(cartao.parametrosGiro(cfg))};
(function(){
  var PONTE = ${avaliador.serializar(avaliador.PONTE)};
  // v7.5.4–v7.5.6: campos da Ordem e o atributo de cada um no .item. O Value
  // usa o data-v (o value real; vazio = sem value), e não o data-value (que tem
  // o RAP no lugar), para o item sem value ir para o fim.
  var ATRIB = { rap: 'data-rap', value: 'data-v' };
  function $(id){ return document.getElementById(id); }
  function textoSeguro(s){
    return String(s == null ? '' : s).replace(/[&<>"']/g, function(c){ return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; });
  }

  // ---------- Conta (v5.2) ----------
  // conta 1 = a principal (montada com o painel); conta 2 = buscada pela ponte
  // só no primeiro toque no nome dela.
  var conta = 1;
  var c2 = { nome: ${avaliador.serializar(r.conta2 ? r.conta2.nome : null)}, carregada: false, carregando: false, erro: null, anuncios: null, timer: null };
  var abaAtual = 'inv';

  // Abas (Perfil / Avaliar trade / Anúncios). Na conta 2 o Avaliar some.
  // v7.5: a aba 'inv' se chama "Perfil" (o id continua 'inv').
  // v8.0: a aba Plano saiu (uma aba "plano" lembrada volta para o Perfil).
  var TITULOS = { inv: 'Perfil', avaliar: 'Avaliar trade', anuncios: 'Anúncios' };
  function aba(x){
    if (!TITULOS[x] || (conta === 2 && x === 'avaliar')) x = 'inv';
    abaAtual = x;
    // Na conta 2, enquanto os itens dela não chegam, o lugar da aba mostra o estado.
    var esperando = conta === 2 && !c2.carregada;
    for (var nome in TITULOS) {
      var el = $('aba-' + nome);
      if (el) el.classList.toggle('oculto', nome !== x || esperando);
    }
    $('c2-estado').classList.toggle('oculto', !esperando);
    // v8.0.2 (H3): nos Anúncios o título grande sai e o chip da conta vai para a
    // linha da busca (#an-conta-slot); nas outras telas ele volta ao cabeçalho.
    // É o mesmo botão (o toque e o mostrar/esconder pelo id continuam valendo).
    var slot = $('an-conta-slot');
    var h3 = x === 'anuncios' && !esperando && !!slot;
    document.body.classList.toggle('an-h3', h3);
    var chip = $('conta-chip');
    if (chip && slot) {
      if (h3 && chip.parentNode !== slot) slot.appendChild(chip);
      else if (!h3 && chip.parentNode === slot && $('meta-hora')) $('meta-hora').parentNode.insertBefore(chip, $('meta-hora'));
    }
    $('titulo').textContent = TITULOS[x];
    // v7.0: a página sabe a aba atual (o Avaliar prende a barra do veredito embaixo).
    document.body.setAttribute('data-aba', x);
    marcarBarra();
    metaHora();
    try { localStorage.setItem('aba', x); } catch (e) {}
    // A aba Anúncios só busca os anúncios quando é aberta.
    if (x === 'anuncios' && !esperando && window.thAbrirAnuncios) window.thAbrirAnuncios();
    // v6.12: o Avaliar pede as vendas/dia dos itens da proposta quando é aberto.
    if (x === 'avaliar' && window.thAbrirAvaliar) { try { window.thAbrirAvaliar(); } catch (e) {} }
  }
  // v7.2: embaixo do título, nos Anúncios, a hora da busca dos anúncios
  // ("busca 14:05", que anuncios.js põe em window.thHoraAnuncios); nas outras
  // abas, "Atualizado HH:MM".
  // v7.9 (AN-1): nos Anúncios o título fica sem hora; a única hora da tela é a
  // "Busca das HH:MM", colada no ↻ (anuncios.js).
  function metaHora(){
    var el = $('meta-hora');
    if (!el) return;
    var h = abaAtual === 'anuncios' && window.thHoraAnuncios;
    el.textContent = abaAtual === 'anuncios' ? (h || '') : 'Atualizado ' + el.getAttribute('data-hora');
  }
  window.thMetaHora = metaHora;
  // v7.0: barra de baixo. A tela atual fica marcada; com o "Mais" aberto, só ele.
  var menuAberto = false;
  function marcarBarra(){
    var bs = document.querySelectorAll('#abas button[data-aba]');
    for (var k = 0; k < bs.length; k++) {
      var b = bs[k].getAttribute('data-aba');
      bs[k].classList.toggle('on', !menuAberto && b === abaAtual);
      bs[k].classList.toggle('oculto', conta === 2 && b === 'avaliar');
    }
    var m = $('mais');
    if (m) m.classList.toggle('on', menuAberto);
  }
  var botoesAba = document.querySelectorAll('#abas button[data-aba]');
  for (var k = 0; k < botoesAba.length; k++) {
    botoesAba[k].addEventListener('click', function(){ aba(this.getAttribute('data-aba')); window.scrollTo(0, 0); });
  }
  // v6.2: aberto pelo toque na notificação -> começa na aba pedida (vale mais que a lembrada).
  var abaInicial = ${avaliador.serializar(r.abaInicial || null)};
  if (abaInicial && TITULOS[abaInicial]) aba(abaInicial);
  else try { var abaSalva = localStorage.getItem('aba'); if (abaSalva && abaSalva !== 'inv' && TITULOS[abaSalva]) aba(abaSalva); } catch (e) {}

  // Blocos recolhíveis (Avaliar trade e Anúncios): lembram se você os abriu ou fechou.
  // (No Inventário, alertas e mudanças ficam na linha de cada item.)
  var recolhiveis = document.querySelectorAll('details.bloco[data-chave]');
  for (var k = 0; k < recolhiveis.length; k++) {
    (function(b){
      var chave = 'aberto:' + b.getAttribute('data-chave');
      try {
        var s = localStorage.getItem(chave);
        if (s === '1') b.open = true;
        else if (s === '0') b.open = false;
      } catch (e) {}
      b.addEventListener('toggle', function(){
        try { localStorage.setItem(chave, b.open ? '1' : '0'); } catch (e) {}
      });
    })(recolhiveis[k]);
  }

  // v6.10: o toque no item abre a tela do item (cartao.js, usada pelas duas contas
  // e pelo Avaliar), com os alertas e as mudanças do período no fim.

  // Liga um bloco do Inventário (o seu ou o da conta 2).
  // INV = menu de cada item (por uaid): a = alertas, m = mudanças em 24h.
  // v7.0: saíram a busca, o "Com alerta" e os outros chips.
  // v7.5.6: a Ordem são 2 botões no bloco, "Por RAP" e "Por value". Tocar no
  // aceso inverte a seta (↓ maior primeiro, ↑ menor primeiro); tocar no outro
  // troca para ele, em ↓. Sempre começa em Por RAP ↓ (a escolha não é salva).
  // Item sem value vai SEMPRE para o fim na ordem por Value, nas duas direções;
  // entre eles (e nos empates), pelo RAP, do maior para o menor.
  function numOrdem(it, campo){
    var s = it.getAttribute(ATRIB[campo]);
    if (s == null || s === '') return null;
    var n = Number(s);
    return isFinite(n) ? n : null;
  }
  function ligarInventario(raiz, INV, TITULO_MUD){
    var lista = raiz.querySelector('.inv-lista');
    var botoesOrdem = raiz.querySelectorAll('.inv-o');
    raiz.thOrdem = 'rap';
    raiz.thDir = 'desc';
    raiz.thOrdenar = function(campo, dir, pisca){
      if (!ATRIB[campo]) campo = 'rap';
      if (dir !== 'asc') dir = 'desc';
      raiz.thOrdem = campo;
      raiz.thDir = dir;
      var linhas = Array.prototype.slice.call(lista.children);
      linhas.sort(function(x, y){
        var p = numOrdem(x, campo), q = numOrdem(y, campo);
        if ((p === null) !== (q === null)) return p === null ? 1 : -1;
        if (p === null || p === q) return Number(y.getAttribute('data-rap')) - Number(x.getAttribute('data-rap'));
        return dir === 'desc' ? q - p : p - q;
      });
      linhas.forEach(function(l){ lista.appendChild(l); });
      // Realce do campo em cada cartão (CSS .inv-lista[data-campo=...]).
      lista.setAttribute('data-campo', campo);
      // v7.5.7: a direção também (v7.5.9: a seta saiu do rótulo; o atributo fica).
      lista.setAttribute('data-dir', dir);
      // Piscadinha curta só quando a pessoa troca a ordem (o CSS respeita o
      // "reduzir movimento"); sai logo, para os números que chegam depois não piscarem.
      lista.classList.remove('pisca');
      if (pisca) {
        void lista.offsetWidth;
        lista.classList.add('pisca');
        clearTimeout(raiz.thPisca);
        raiz.thPisca = setTimeout(function(){ lista.classList.remove('pisca'); }, 700);
      }
      // O botão do campo fica aceso e com a seta; o outro, sem seta.
      for (var k = 0; k < botoesOrdem.length; k++) {
        var on = botoesOrdem[k].getAttribute('data-campo') === campo;
        botoesOrdem[k].classList.toggle('on', on);
        botoesOrdem[k].setAttribute('aria-pressed', on ? 'true' : 'false');
        var s = botoesOrdem[k].querySelector('.o-seta');
        if (s) s.textContent = on ? (dir === 'desc' ? '↓' : '↑') : '';
      }
    };
    raiz.thOrdenar('rap', 'desc');
    for (var k = 0; k < botoesOrdem.length; k++) {
      botoesOrdem[k].addEventListener('click', function(ev){
        var campo = ev.currentTarget.getAttribute('data-campo');
        var dir = campo === raiz.thOrdem ? (raiz.thDir === 'desc' ? 'asc' : 'desc') : 'desc';
        raiz.thOrdenar(campo, dir, true);
      });
    }

    // Avisos gerais: o "!" mostra ou esconde o texto.
    var botaoAviso = raiz.querySelector('.f-alerta');
    if (botaoAviso) botaoAviso.addEventListener('click', function(){
      var txt = raiz.querySelector('.f-aviso');
      var abre = txt.classList.contains('oculto');
      txt.classList.toggle('oculto', !abre);
      botaoAviso.setAttribute('aria-expanded', abre ? 'true' : 'false');
    });

    lista.addEventListener('click', function(ev){
      var it = ev.target.closest('.item');
      if (!it) return;
      var info = INV[it.getAttribute('data-uaid')] || { a: [], m: [] };
      var img = it.querySelector('img.thumb');
      // v8.0: o conselho do item (anuncios.js, desenharConselhos) com o motivo
      // vai em primeiro nos alertas da tela do item.
      var cs = it.getAttribute('data-cs');
      var alertas = cs ? [[cs, 'sub']].concat(info.a || []) : info.a;
      // Os dados do item são buscados só agora, neste toque.
      if (window.thItem) window.thItem.abrir({
        id: it.getAttribute('data-asset'),
        nome: it.getAttribute('data-titulo'),
        thumb: img ? img.getAttribute('src') : null,
        alertas: alertas,
        mudancas: info.m,
        tituloMud: TITULO_MUD
      });
    });
  }
  ligarInventario($('inv-1'), ${avaliador.serializar(menu)}, ${avaliador.serializar(tituloMud)});

  // ---------- v6.11: vendas/dia e Best Price na linha ----------
  // Pede a fila ao Scriptable uns segundos depois de a tela abrir (a conta 2
  // pede quando os itens dela chegam). Cada item atualizado volta por receberLinhas.
  function pedirLinhas(conta){
    try {
      var f = document.createElement('iframe');
      f.style.display = 'none';
      f.src = PONTE + 'linhas?conta=' + conta + '&t=' + Date.now();
      document.body.appendChild(f);
      setTimeout(function(){ if (f.parentNode) f.parentNode.removeChild(f); }, 5000);
    } catch (e) {}
  }
  // v7.5.7/v7.5.8: as vendas/dia e o Best chegam depois, pela fila, e preenchem
  // as linhas do cartão (mesma regra do linhaItem/bestHtml no html.js). A
  // linha cinza (.dt) fica só com "Demanda · extras" e não muda aqui.
  function montarDt(it, ln){
    var ev = it.querySelector('.li-vd .num');
    if (ev && ln.tv) {
      ev.textContent = ln.tv;
      // v7.9: cor pela régua de giro (vendas × value base do item), como nos Anúncios.
      var cg = typeof giroCor === 'function' && ln.v != null ? giroCor(ln.v, Number(it.getAttribute('data-value')) || 0, TH_GIRO) : null;
      ev.className = 'num' + (cg === 'pos' || cg === 'neg' ? ' ' + cg : '');
    }
    var eb = it.querySelector('.li-b');
    var nb = eb && eb.querySelector('.num');
    if (nb && ln.tb && typeof ln.b === 'number') {
      var acima = ln.b > Number(it.getAttribute('data-rap'));
      nb.textContent = ln.tb + (acima ? ' ▲' : '');
      nb.classList.remove('sem');
      eb.classList.toggle('on', acima);
    }
  }
  window.receberLinhas = function(mapa, diag){
    var dl = $('diag-linhas');
    if (dl && diag) dl.textContent = diag;
    for (var id in mapa || {}) {
      if (!/^\\d+$/.test(id)) continue;
      var ln = mapa[id];
      if (!ln) continue;
      var its = document.querySelectorAll('.inv-lista .item[data-asset="' + id + '"]');
      for (var k = 0; k < its.length; k++) {
        var it = its[k];
        it.setAttribute('data-vendas', ln.v != null ? ln.v : -1);
        if (ln.tv || ln.tb) montarDt(it, ln);
      }
    }
    // v7.5.5: a Ordem é só por RAP ou Value, que não mudam aqui: nada a reordenar.
    // v6.12: a linha dos itens da proposta (Avaliar) usa as mesmas respostas.
    if (window.thAoReceberLinhas) { try { window.thAoReceberLinhas(mapa || {}); } catch (e) {} }
    // v6.13: e também o selo de giro e os itens do cartão aberto dos Anúncios.
    if (window.thAoReceberLinhasAn) { try { window.thAoReceberLinhasAn(mapa || {}); } catch (e) {} }
  };
  setTimeout(function(){ pedirLinhas(1); }, ${Number(cfg.CARTAO_LINHA_ESPERA_MS) || 2500});

  // ---------- Alternador de conta (v5.2) ----------
  function inicial(s){ return String(s || '?').charAt(0).toUpperCase(); }
  var PRINCIPAL = ${avaliador.serializar(r.usuario.nome)};
  // Chip sob o título: mostra a conta ATUAL; some se não houver conta 2.
  function mostrarBotoesConta(){
    var nomeAtual = conta === 2 ? c2.nome : PRINCIPAL;
    $('conta-chip').classList.toggle('oculto', !c2.nome);
    // v7.5: o "Trocar conta" dentro do cartão do Perfil (nas duas contas).
    var trocas = document.querySelectorAll('.pf-trocar');
    for (var q = 0; q < trocas.length; q++) trocas[q].classList.toggle('oculto', !c2.nome);
    $('chip-nome').textContent = nomeAtual || '';
    $('chip-ini').textContent = inicial(nomeAtual);
    $('chip-ini').classList.toggle('c2', conta === 2);
    // v7.9 (C2-1): "Trocar conta" é só alternar entre as contas (chip ⇄ ou o
    // botão do Perfil); escolher outra pessoa como conta 2 é "Mudar a conta 2".
    $('m-trocar').textContent = c2.nome ? 'Mudar a conta 2 (' + c2.nome + ')' : 'Adicionar conta 2';
    $('m-remover').classList.toggle('oculto', !c2.nome);
    // v7.0: o bloco "Conta 2" do Mais diz o que o toque faz.
    $('m-c2-sub').textContent = c2.nome ? 'Mudar ou remover' : 'Adicionar outra conta';
    // v6.13: o Diário é da conta principal; some do menu enquanto você vê a conta 2.
    if ($('m-diario')) $('m-diario').classList.toggle('oculto', conta === 2);
  }
  // Estado da conta 2 enquanto os itens dela não chegam (buscando ou erro).
  function desenharEstadoC2(){
    var el = $('c2-estado');
    if (c2.carregando) {
      el.innerHTML = '<p class="meta">Buscando os itens de ' + textoSeguro(c2.nome) + '...</p><div class="esq alto"></div><div class="esq"></div><div class="esq"></div>';
    } else if (c2.erro) {
      // v7.9 (ES-3): frase simples; o motivo técnico fica no Diagnóstico ("Conta 2").
      el.innerHTML = '<p class="aviso">Não deu para buscar os itens de ' + textoSeguro(c2.nome) + ' agora.</p>' +
        '<div class="acoes"><button type="button" class="btn" id="c2-tentar">Tentar de novo</button><button type="button" class="btn sec" id="c2-trocar2">Mudar a conta 2</button></div>';
      $('c2-tentar').addEventListener('click', function(){ pedirConta2('conta2/carregar'); });
      $('c2-trocar2').addEventListener('click', function(){ abrirForm(); });
    } else {
      el.innerHTML = '';
    }
  }
  function mostrarConta(k){
    if (k === 2 && !c2.nome) k = 1;
    conta = k;
    document.body.classList.toggle('c2ativa', k === 2);
    $('inv-1').classList.toggle('oculto', k !== 1);
    $('inv-2').classList.toggle('oculto', k !== 2);
    $('faixa-conta').classList.toggle('oculto', k !== 2);
    $('fc-ini').textContent = inicial(c2.nome);
    $('fc-txt').textContent = 'Vendo a conta de ' + (c2.nome || '');
    mostrarBotoesConta();
    desenharEstadoC2();
    // A aba Anúncios passa a cruzar os anúncios com os itens da conta escolhida.
    if (window.thAnunciosConta) {
      try { window.thAnunciosConta(k === 2 && c2.carregada ? c2.anuncios : null); } catch (e) {}
    }
    aba(abaAtual);
    if (k === 2 && !c2.carregada && !c2.carregando && !c2.erro) pedirConta2('conta2/carregar');
  }
  // Pede à ponte (o Scriptable intercepta o endereço; nada sai do iPhone).
  function pedirConta2(caminho){
    c2.carregando = true;
    c2.erro = null;
    desenharEstadoC2();
    var f = document.createElement('iframe');
    f.style.display = 'none';
    f.src = PONTE + caminho + (caminho.indexOf('?') < 0 ? '?' : '&') + 't=' + Date.now();
    document.body.appendChild(f);
    setTimeout(function(){ if (f.parentNode) f.parentNode.removeChild(f); }, 5000);
    clearTimeout(c2.timer);
    c2.timer = setTimeout(function(){
      if (!c2.carregando) return;
      c2.carregando = false;
      c2.erro = 'sem resposta do Scriptable';
      desenharEstadoC2();
    }, 120000);
  }
  window.receberConta2 = function(res){
    clearTimeout(c2.timer);
    c2.carregando = false;
    res = res || { erro: 'resposta vazia' };
    var diag = $('diag-conta2');
    if (diag) diag.textContent = 'Conta 2: ' + (res.diag || res.erro || (res.removida ? 'removida' : ''));
    if (res.removida) {
      c2 = { nome: null, carregada: false, carregando: false, erro: null, anuncios: null, timer: null };
      $('inv-2').innerHTML = '';
      mostrarConta(1);
      return;
    }
    if (res.erro) {
      if (res.acao === 'salvar') {
        // Username novo recusado: a conta 2 anterior (se houver) continua.
        c2.nome = res.nome || null;
        c2.erro = null;
        mostrarConta(c2.nome ? conta : 1);
        abrirForm(res.erro, res.tentado);
        return;
      }
      c2.erro = res.erro;
      desenharEstadoC2();
      aba(abaAtual);
      return;
    }
    c2.nome = res.nome;
    c2.carregada = true;
    c2.erro = null;
    c2.anuncios = { inventario: res.inventario, meuId: res.id, chave: '-c2', nome: res.nome };
    // Miniaturas dos itens dela entram no mesmo objeto usado pela aba Anúncios.
    if (typeof TH_D !== 'undefined' && TH_D.miniaturas) {
      for (var id in res.miniaturas || {}) if (!TH_D.miniaturas[id]) TH_D.miniaturas[id] = res.miniaturas[id];
    }
    var raiz = $('inv-2');
    raiz.innerHTML = res.html;
    ligarInventario(raiz, res.menu || {}, res.titulo || 'Mudanças');
    pedirLinhas(2);
    // v8.0: o conselho de cada item na linha (anuncios.js).
    if (window.thPerfilConselhos) { try { window.thPerfilConselhos(); } catch (e) {} }
    if (conta === 2) mostrarConta(2);
    else mostrarBotoesConta();
  };

  // Toque no chip: troca para a outra conta.
  // v7.9 (auditoria C2-1): o "Voltar" da faixa saiu (fazia o mesmo que o chip
  // e o "Trocar conta" do Perfil); a faixa só informa de quem é a conta.
  $('conta-chip').addEventListener('click', function(){
    mostrarConta(conta === 1 ? 2 : 1);
    window.scrollTo(0, 0);
  });
  // v7.5: "Trocar conta" no cartão do Perfil faz o mesmo que o chip do cabeçalho.
  document.addEventListener('click', function(ev){
    if (!ev.target.closest || !ev.target.closest('.pf-trocar')) return;
    mostrarConta(conta === 1 ? 2 : 1);
    window.scrollTo(0, 0);
  });

  // ---------- Menu "Mais" (v7.0: blocos) e formulário da conta 2 ----------
  var removerArmado = null;
  function subtituloTema(){
    var t = document.documentElement.getAttribute('data-tema');
    var el = $('m-tema-sub');
    if (el) el.textContent = 'Agora: ' + (t && TH_TEMAS[t] && TH_TEMAS[t].n ? TH_TEMAS[t].n : 'seguindo o iPhone');
  }
  // v7.8: o bloco "Alvos" mostra quantos itens há.
  function subtituloAlvos(){
    var el = $('m-alvos-sub');
    if (!el || !window.thAlvos) return;
    var n = window.thAlvos.qtd();
    el.textContent = n ? n + (n === 1 ? ' item que você quer' : ' itens que você quer') : 'Itens que você quer';
  }
  function abrirMenu(){
    mostrarBotoesConta();
    subtituloTema();
    subtituloAlvos();
    menuAberto = true;
    marcarBarra();
    $('m-fundo').classList.remove('oculto');
    $('m-folha').classList.remove('oculto');
  }
  function fecharMenu(){
    $('m-fundo').classList.add('oculto');
    $('m-folha').classList.add('oculto');
    menuAberto = false;
    marcarBarra();
  }
  // Folha da conta 2 (Trocar / Remover), aberta pelo bloco "Conta 2".
  function fecharC2(){
    $('c-fundo').classList.add('oculto');
    $('c-folha').classList.add('oculto');
    clearTimeout(removerArmado);
    removerArmado = null;
    $('m-remover').textContent = 'Remover conta 2';
  }
  $('m-conta2').addEventListener('click', function(){
    fecharMenu();
    if (!c2.nome) { abrirForm(); return; }
    mostrarBotoesConta();
    $('c-fundo').classList.remove('oculto');
    $('c-folha').classList.remove('oculto');
  });
  $('c-fundo').addEventListener('click', fecharC2);
  $('c-cancelar').addEventListener('click', fecharC2);
  // Diagnóstico (v7.0: saiu do fim da página e fica no Mais).
  function fecharDiag(){
    $('d-fundo').classList.add('oculto');
    $('d-folha').classList.add('oculto');
  }
  $('m-diag').addEventListener('click', function(){
    fecharMenu();
    $('d-fundo').classList.remove('oculto');
    $('d-folha').classList.remove('oculto');
  });
  // v7.8: tela "Alvos" (desenhada pela aba Anúncios).
  if ($('m-alvos')) $('m-alvos').addEventListener('click', function(){
    fecharMenu();
    if (window.thAbrirAlvos) window.thAbrirAlvos();
  });
  // v7.9.8: teste do hold (descobrir há quanto tempo o item está na conta).
  window.receberHoldTeste = function(txt){
    var el = $('diag-hold');
    if (el) el.textContent = String(txt || '');
  };
  // v7.9.10: "Copiar diagnóstico". O Scriptable lê o texto daqui (evaluateJavaScript,
  // sem limite de URL) e copia com Pasteboard.copy; depois chama receberCopiado.
  window.thTextoDiag = function(){
    var partes = [];
    var tit = document.querySelector('#d-folha > p');
    if (tit) partes.push(tit.textContent);
    var ps = document.querySelectorAll('#d-folha .dg-in > p');
    for (var i = 0; i < ps.length; i++) if (ps[i].textContent) partes.push(ps[i].textContent);
    var ta = document.querySelector('#d-folha .dg-in textarea');
    if (ta && ta.value) partes.push(ta.value);
    return partes.join('\\n\\n');
  };
  var copiarTimer = null;
  window.receberCopiado = function(ok){
    var b = $('diag-copiar');
    if (!b) return;
    b.textContent = ok ? 'Copiado ✓' : 'Não consegui copiar';
    clearTimeout(copiarTimer);
    copiarTimer = setTimeout(function(){ b.textContent = 'Copiar diagnóstico'; }, 2000);
  };
  $('diag-copiar').addEventListener('click', function(){
    try {
      var f = document.createElement('iframe');
      f.style.display = 'none';
      f.src = PONTE + 'copiardiag?t=' + Date.now();
      document.body.appendChild(f);
      setTimeout(function(){ if (f.parentNode) f.parentNode.removeChild(f); }, 5000);
    } catch (e) {
      window.receberCopiado(false);
    }
  });
  $('diag-hold-btn').addEventListener('click', function(){
    var el = $('diag-hold');
    if (el) el.textContent = 'Teste de hold: rodando… (pode levar até 1 minuto)';
    try {
      var f = document.createElement('iframe');
      f.style.display = 'none';
      f.src = PONTE + 'holdteste?t=' + Date.now();
      document.body.appendChild(f);
      setTimeout(function(){ if (f.parentNode) f.parentNode.removeChild(f); }, 5000);
    } catch (e) {
      if (el) el.textContent = 'Teste de hold: não consegui pedir ao Scriptable (' + e + ')';
    }
  });
  // v8.0.4: teste da Inventory API. A chave sai do campo só quando o Scriptable lê (thChaveInv).
  var invChaveSim = ${r.chaveInv ? 'true' : 'false'};
  window.thChaveInv = function(){
    var c = $('diag-inv-chave');
    return c ? c.value : '';
  };
  window.receberChaveInv = function(msg){
    var c = $('diag-inv-chave');
    if (c) c.value = '';
    var el = $('diag-inv');
    if (el) el.textContent = 'Teste do inventário novo: ' + String(msg || '');
  };
  window.receberInvTeste = function(txt){
    var el = $('diag-inv');
    if (el) el.textContent = String(txt || '');
  };
  function pedirPonte(nome){
    var f = document.createElement('iframe');
    f.style.display = 'none';
    f.src = PONTE + nome + '?t=' + Date.now();
    document.body.appendChild(f);
    setTimeout(function(){ if (f.parentNode) f.parentNode.removeChild(f); }, 5000);
  }
  $('diag-inv-grava').addEventListener('click', function(){
    var el = $('diag-inv');
    try { pedirPonte('chaveinv'); } catch (e) {
      if (el) el.textContent = 'Teste do inventário novo: não consegui pedir ao Scriptable (' + e + ')';
    }
  });
  window.receberDonosTeste = function(txt){
    var el = $('diag-donos');
    if (el) el.textContent = String(txt || '');
  };
  $('diag-donos-btn').addEventListener('click', function(){
    var el = $('diag-donos');
    if (el) el.textContent = 'Teste dos donos: rodando… (pode levar até 1 minuto)';
    try { pedirPonte('donosteste'); } catch (e) {
      if (el) el.textContent = 'Teste dos donos: não consegui pedir ao Scriptable (' + e + ')';
    }
  });
  $('diag-inv-btn').addEventListener('click', function(){
    var el = $('diag-inv');
    if (el) el.textContent = 'Teste do inventário novo: rodando… (pode levar até 1 minuto)';
    try { pedirPonte('invteste'); } catch (e) {
      if (el) el.textContent = 'Teste do inventário novo: não consegui pedir ao Scriptable (' + e + ')';
    }
  });
  $('d-fundo').addEventListener('click', fecharDiag);
  $('d-fechar').addEventListener('click', fecharDiag);
  function abrirForm(erro, tentado){
    fecharMenu();
    fecharC2();
    $('c2-campo').value = tentado || c2.nome || '';
    $('c2-erro').textContent = erro || '';
    $('c2-erro').classList.toggle('oculto', !erro);
    $('f-fundo').classList.remove('oculto');
    $('f-folha').classList.remove('oculto');
  }
  function fecharForm(){
    $('f-fundo').classList.add('oculto');
    $('f-folha').classList.add('oculto');
    try { $('c2-campo').blur(); } catch (e) {}
  }
  $('mais').addEventListener('click', abrirMenu);
  $('m-fundo').addEventListener('click', fecharMenu);
  $('m-cancelar').addEventListener('click', fecharMenu);
  $('m-trocar').addEventListener('click', function(){ abrirForm(); });
  // Remover pede um segundo toque (sem confirm(), que pode não existir no Scriptable).
  $('m-remover').addEventListener('click', function(){
    var b = this;
    if (!removerArmado) {
      b.textContent = 'Toque de novo para remover';
      removerArmado = setTimeout(function(){ removerArmado = null; b.textContent = 'Remover conta 2'; }, 3000);
      return;
    }
    fecharC2();
    mostrarConta(1);
    pedirConta2('conta2/remover');
  });
  // ---------- Temas (v5.3) ----------
  // O toque aplica na hora e salva no iPhone; a folha fica aberta para testar outros.
  function temaAtual(){
    var t = document.documentElement.getAttribute('data-tema');
    if (t) return t;
    try { return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'azul'; } catch (e) { return 'azul'; }
  }
  function marcarTemas(){
    var at = temaAtual();
    var ops = document.querySelectorAll('#t-folha .t-op');
    for (var k = 0; k < ops.length; k++) ops[k].classList.toggle('on', ops[k].getAttribute('data-t') === at);
  }
  function fecharTemas(){
    $('t-fundo').classList.add('oculto');
    $('t-folha').classList.add('oculto');
  }
  // v7.0: carrossel. As fontes dos títulos ("Aa") das miniaturas são pedidas só
  // na primeira abertura; a miniatura do tema atual vem para o meio.
  var TH_FONTES_AMOSTRAS = ${avaliador.serializar(temas.fontesAmostras())};
  $('m-temas').addEventListener('click', function(){
    fecharMenu();
    marcarTemas();
    if (TH_FONTES_AMOSTRAS && !$('fonte-amostras')) {
      try {
        var l = document.createElement('link');
        l.id = 'fonte-amostras';
        l.rel = 'stylesheet';
        l.href = TH_FONTES_AMOSTRAS;
        document.head.appendChild(l);
      } catch (e) {}
    }
    $('t-fundo').classList.remove('oculto');
    $('t-folha').classList.remove('oculto');
    try {
      var on = document.querySelector('#t-car .t-op.on'), car = $('t-car');
      if (on && car) car.scrollLeft = Math.max(0, on.offsetLeft - (car.clientWidth - on.offsetWidth) / 2);
    } catch (e) {}
  });
  // ---------- Diário (v6.13: tela própria pelo menu ⋯) ----------
  // O número de perguntas aparece no bloco ("1 pergunta esperando"); diario.js avisa quando muda.
  window.thAoMudarDiario = function(n){
    var el = $('m-dia-n');
    if (el) el.textContent = n ? n + (n === 1 ? ' pergunta esperando' : ' perguntas esperando') : 'Lucro e trades';
  };
  if ($('m-diario')) $('m-diario').addEventListener('click', function(){
    fecharMenu();
    if (window.thAbrirDiario) window.thAbrirDiario();
  });
  // ---------- Ajuda (v5.4) ----------
  $('m-ajuda').addEventListener('click', function(){
    fecharMenu();
    if (window.thAbrirAjuda) window.thAbrirAjuda();
  });

  $('t-fundo').addEventListener('click', fecharTemas);
  $('t-pronto').addEventListener('click', fecharTemas);
  $('t-folha').addEventListener('click', function(ev){
    var b = ev.target.closest('.t-op');
    if (!b) return;
    thTema(b.getAttribute('data-t'), true);
    marcarTemas();
  });

  $('f-fundo').addEventListener('click', fecharForm);
  $('c2-cancelar').addEventListener('click', fecharForm);
  $('f-folha').addEventListener('submit', function(ev){
    ev.preventDefault();
    var u = $('c2-campo').value.trim();
    if (!/^[A-Za-z0-9_]{3,20}$/.test(u)) {
      $('c2-erro').textContent = 'O username do Roblox tem de 3 a 20 letras, números ou _.';
      $('c2-erro').classList.remove('oculto');
      return;
    }
    fecharForm();
    // Mostra a conta nova já buscando; a resposta da ponte confirma (ou recusa).
    c2.nome = u;
    c2.carregada = false;
    c2.anuncios = null;
    $('inv-2').innerHTML = '';
    // Primeiro marca "buscando" (para mostrarConta não pedir de novo), depois troca a tela.
    pedirConta2('conta2/salvar?u=' + encodeURIComponent(u));
    mostrarConta(2);
  });
})();
</script>
${av.erro ? '' : avaliador.script(av.json, cfg) + anuncios.script(cfg, r.usuario.id, r.meusItens, r.alvos, r.abertos)}
${cartao.script(avaliador.serializar(avaliador.PONTE), avaliador.serializar(cartao.parametrosGiro(cfg)))}
${ajuda.script()}
${temas.script(avaliador.PONTE)}
${dia ? diario.script(avaliador.serializar(dia.dados), avaliador.serializar(avaliador.PONTE), avaliador.serializar(dia.miniaturas || {})) : ''}
</body></html>`;
}

module.exports = { gerar, inventario, temaValido: temas.temaValido, temaAtual: temas.temaAtual };
