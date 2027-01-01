// Widgets da tela inicial ("Meus itens", 3 tamanhos) e da tela bloqueada.
// v9: igual ao desenho guia-trade/prototipos/app-completo.html (Ajustes > Widget): Value no
// topo com a hora dos dados e, embaixo, a foto, o value e a variação do dia dos maiores itens.
// O grande e o médio mostram também quanto o total mudou em 30 dias. Sempre em fundo preto.
const a = require('analise');

const C = {
  fundo: new Color('#000000'),
  texto: new Color('#eceef1'),
  dim: new Color('#a3a8b0'),
  val: new Color('#b79bff'),
  claro: new Color('#c4b0ff'),
  pos: new Color('#22e06b'),
  neg: new Color('#ff4d4d'),
  foto: new Color('#3a3f47'),
  selo: new Color('#d93a40'),
  vezes: new Color('#0b0c0e', 0.9),
  branco: new Color('#ffffff'),
  ponteiro: new Color('#23262b'),
};
const MAX_ITENS = 8; // o grande
const SOBRA = 4; // o relógio passa 4 px da foto, em cima e do lado

// Lado do widget em cada largura de iPhone: [pequeno, largura do médio e do grande].
function medidas() {
  let l = 393;
  try {
    const s = Device.screenSize();
    l = Math.min(s.width, s.height);
  } catch (e) {
    // sem o tamanho da tela: iPhone 15
  }
  if (l >= 428) return [170, 364];
  if (l >= 414) return [169, 360];
  if (l >= 390) return [158, 338];
  if (l >= 375) return [148, 321];
  return [141, 292];
}

function hora(ms) {
  const d = new Date(ms);
  const z = (x) => String(x).padStart(2, '0');
  return z(d.getHours()) + ':' + z(d.getMinutes());
}
// A hora DOS DADOS, não a de quando o widget rodou.
function horaDados(r) {
  const og = (r.diag && r.diag.origem) || {};
  return hora(og.dadosEm > 0 ? og.dadosEm : r.agora);
}

// 12.345 -> "12,3K" (igual ao app).
function curto(n) {
  n = Math.abs(n);
  if (n < 1000) return String(Math.round(n));
  const m = n >= 999950;
  return String(Math.round(n / (m ? 1e5 : 100)) / 10).replace('.', ',') + (m ? 'M' : 'K');
}
function sinal(n) {
  return n < 0 ? '−' : '+';
}

// Cópias iguais (mesmo item, as duas livres ou as duas em hold) viram uma só, com n = quantas.
function agrupar(itens) {
  const m = {};
  const l = [];
  for (const i of itens) {
    const k = i.assetId + (i.hold ? 'h' : '');
    if (m[k]) m[k].n++;
    else l.push((m[k] = Object.assign({}, i, { n: 1 })));
  }
  return l;
}

// Size, DrawContext, Path, Rect e Point não vêm do loader (são globais do Scriptable): se algum
// faltar, o widget sai sem aquele desenho em vez de não abrir.
function tam(w, h) {
  return typeof Size !== 'undefined' ? new Size(w, h) : null;
}
function imagem(pilha, fazer, w, h, reserva) {
  let img = null;
  try {
    img = fazer();
  } catch (e) {
    img = reserva || null;
  }
  if (!img) return;
  const im = pilha.addImage(img);
  const t = tam(w, h);
  if (t) im.imageSize = t;
}

function texto(pilha, conteudo, fonte, cor) {
  const t = pilha.addText(conteudo);
  t.font = fonte;
  t.textColor = cor;
  t.lineLimit = 1;
  t.minimumScaleFactor = 0.6;
  return t;
}

// ---------- Desenhos (as pilhas do widget não ficam umas por cima das outras) ----------
function tela(w, h) {
  const ctx = new DrawContext();
  ctx.size = new Size(w, h);
  ctx.opaque = false;
  ctx.respectScreenScale = true;
  return ctx;
}
function redondo(ctx, x, y, w, h, raio, cor) {
  const p = new Path();
  p.addRoundedRect(new Rect(x, y, w, h), raio, raio);
  ctx.addPath(p);
  ctx.setFillColor(cor);
  ctx.fillPath();
}
function caminho(pontos, fecha) {
  const p = new Path();
  pontos.forEach((q, k) => (k ? p.addLine(new Point(q[0], q[1])) : p.move(new Point(q[0], q[1]))));
  if (fecha) p.closeSubpath();
  return p;
}
function traco(ctx, pontos, fecha, largura, cor) {
  ctx.addPath(caminho(pontos, fecha));
  ctx.setStrokeColor(cor);
  ctx.setLineWidth(largura);
  ctx.strokePath();
}

// Ícone do value (o hexágono do desenho, 24x24).
function iconeX(px) {
  const e = px / 24;
  const pts = (l) => l.map((q) => [q[0] * e, q[1] * e]);
  const ctx = tela(px, px);
  traco(ctx, pts([[12, 2.2], [20.5, 7], [20.5, 17], [12, 21.8], [3.5, 17], [3.5, 7]]), true, 2.4 * e, C.val);
  ctx.addPath(caminho(pts([[12, 6.6], [16.7, 9.3], [16.7, 14.7], [12, 17.4], [7.3, 14.7], [7.3, 9.3]]), true));
  ctx.setFillColor(C.val);
  ctx.fillPath();
  ctx.setFillColor(C.fundo);
  ctx.fillRect(new Rect(10 * e, 10 * e, 4 * e, 4 * e));
  return ctx.getImage();
}
function iconeCaixas(px) {
  const e = px / 24;
  const ctx = tela(px, px);
  for (const [x, y] of [[3, 3], [13, 3], [3, 13], [13, 13]]) redondo(ctx, x * e, y * e, 8 * e, 8 * e, 2.2 * e, C.claro);
  return ctx.getImage();
}

// A foto do item com o relógio (em hold) ou "×N" (repetido). A imagem tem SOBRA dos lados
// e em cima, para o relógio passar da foto.
function foto(i, img, px) {
  const ctx = tela(px + 2 * SOBRA, px + SOBRA);
  redondo(ctx, SOBRA, SOBRA, px, px, 11, C.foto);
  if (img) ctx.drawImageInRect(img, new Rect(SOBRA, SOBRA, px, px));
  if (i.hold) {
    const x = px + SOBRA * 2 - 18;
    redondo(ctx, x, 0, 18, 18, 9, C.selo);
    redondo(ctx, x + 3.6, 3.6, 10.8, 10.8, 5.4, C.branco);
    traco(ctx, [[x + 9, 6], [x + 9, 9], [x + 10.9, 10.4]], false, 1.3, C.ponteiro);
  } else if (i.n > 1) {
    const t = '×' + i.n;
    const w = 10 + 7 * t.length;
    const x = px + SOBRA - 3 - w;
    const y = px + SOBRA - 3 - 16;
    redondo(ctx, x, y, w, 16, 8, C.vezes);
    ctx.setFont(Font.boldSystemFont(11));
    ctx.setTextColor(C.branco);
    ctx.setTextAlignedCenter();
    ctx.drawTextInRect(t, new Rect(x, y + 1, w, 14));
  }
  return ctx.getImage();
}

// ---------- Partes ----------
function topo(w, r) {
  const t = w.addStack();
  t.layoutHorizontally();
  t.centerAlignContent();
  texto(t, 'Value', Font.semiboldSystemFont(13), C.dim);
  t.addSpacer();
  texto(t, horaDados(r), Font.systemFont(13), C.dim);
}

function numero(pilha, txt, fonte) {
  const l = pilha.addStack();
  l.layoutHorizontally();
  l.centerAlignContent();
  l.spacing = 5;
  imagem(l, () => iconeX(21), 21, 21);
  texto(l, txt, Font.heavySystemFont(fonte), C.val);
}

// "+12,3K (8%)": quanto o total mudou em 30 dias. Sem histórico, nada.
function ganho(pilha, r) {
  if (!(r.base30 > 0)) return;
  const g = r.totais.value - r.base30;
  texto(pilha, sinal(g) + curto(g) + ' (' + Math.round((Math.abs(g) / r.base30) * 100) + '%)', Font.boldSystemFont(14), g < 0 ? C.neg : C.pos);
}

// Quanto o item mudou no dia, em %. null sem o retrato de 24h.
function varDia(r, i) {
  const base = r.comparacoes.dia.base;
  const b = base && base.itens ? base.itens[i.uaid] : null;
  if (!b || !(b.valorEfetivo > 0)) return null;
  return Math.round(((i.valorEfetivo - b.valorEfetivo) / b.valorEfetivo) * 1000) / 10;
}

function centro(pilha, conteudo, fonte, cor, larg) {
  const s = pilha.addStack();
  s.layoutHorizontally();
  const tm = tam(larg, 0);
  if (tm) s.size = tm;
  s.addSpacer();
  texto(s, conteudo, fonte, cor);
  s.addSpacer();
}

// n itens em linhas de c colunas, encostados embaixo. util = largura sem as margens.
function grade(w, r, lista, c, util) {
  const px = Math.floor((util - 8 * (c - 1)) / c);
  for (let k = 0; k < lista.length; k += c) {
    if (k) w.addSpacer(4);
    const linha = w.addStack();
    linha.layoutHorizontally();
    linha.topAlignContent();
    for (const i of lista.slice(k, k + c)) {
      const larg = px + 2 * SOBRA;
      const s = linha.addStack();
      s.layoutVertically();
      const img = r.imagens[String(i.assetId)];
      imagem(s, () => foto(i, img, px), larg, px + SOBRA, img);
      s.addSpacer(3);
      centro(s, curto(i.valorEfetivo), Font.boldSystemFont(14), C.texto, larg);
      const p = varDia(r, i);
      centro(s, p == null ? ' ' : (p ? sinal(p) : '') + String(Math.abs(p)).replace('.', ',') + '%', Font.boldSystemFont(12), p > 0 ? C.pos : p < 0 ? C.neg : C.dim, larg);
    }
    linha.addSpacer();
  }
}

function vazio(w, pequeno) {
  w.addSpacer();
  const linha = (fn) => {
    const s = w.addStack();
    s.layoutHorizontally();
    s.addSpacer();
    fn(s);
    s.addSpacer();
  };
  linha((s) => imagem(s, () => iconeCaixas(28), 28, 28));
  w.addSpacer(6);
  linha((s) => texto(s, 'Nenhum item ainda', Font.boldSystemFont(14), C.texto));
  if (!pequeno) {
    w.addSpacer(6);
    linha((s) => texto(s, 'Abra o Trade Helper', Font.systemFont(14), C.dim));
  }
  w.addSpacer();
}

// Margem de um bloco que não é a grade (a grade começa SOBRA px antes, por causa do relógio).
function recuado(w) {
  const s = w.addStack();
  s.layoutVertically();
  s.setPadding(0, SOBRA, 0, SOBRA);
  return s;
}

function meusItens(w, r, familia) {
  const pequeno = familia === 'small';
  const medio = familia === 'medium';
  const m = pequeno || medio ? 14 : 16;
  w.setPadding(m, m - SOBRA, m, m - SOBRA);
  if (!r.itens.length) return vazio(w, pequeno);
  const util = medidas()[pequeno ? 0 : 1] - 2 * m;
  const lista = agrupar(r.itens);
  const cima = recuado(w);
  topo(cima, r);
  if (pequeno) {
    numero(cima, curto(r.totais.value), 28);
  } else if (medio) {
    const l = cima.addStack();
    l.layoutHorizontally();
    l.centerAlignContent();
    l.spacing = 10;
    numero(l, a.fmtNum(r.totais.value), 22);
    ganho(l, r);
    l.addSpacer();
  } else {
    numero(cima, a.fmtNum(r.totais.value), 34);
    ganho(cima, r);
  }
  w.addSpacer();
  if (pequeno) grade(w, r, lista.slice(0, 3), 3, util);
  else if (medio) grade(w, r, lista.slice(0, 6), 6, util);
  else grade(w, r, lista.slice(0, MAX_ITENS), 4, util);
}

// ---------- Tela bloqueada (o iOS deixa monocromático; o desenho não tem) ----------
// "12 itens · 3 hold · 1 alerta". O hold só aparece quando há algum.
function rodapeContagem(r) {
  const n = r.riscos.length;
  const h = r.itens.filter((i) => i.hold).length;
  return r.totais.qtd + ' itens · ' + (h ? h + ' hold · ' : '') + n + (n === 1 ? ' alerta' : ' alertas');
}
function bloqueio(w, r, familia) {
  const c = r.comparacoes.dia;
  const pv = c.var && c.var.value && c.var.value.pct != null && a.fmtVar(c.var.value.pct) ? ' ' + a.fmtVar(c.var.value.pct) : '';
  const pr = c.var && c.var.rap && c.var.rap.pct != null && a.fmtVar(c.var.rap.pct) ? ' ' + a.fmtVar(c.var.rap.pct) : '';
  if (familia === 'accessoryInline') {
    texto(w, 'RAP ' + a.abreviar(r.totais.rap) + pr, Font.systemFont(12), Color.white());
    return;
  }
  if (familia === 'accessoryCircular') {
    texto(w, a.abreviar(r.totais.rap), Font.semiboldSystemFont(14), Color.white());
    return;
  }
  texto(w, 'RAP ' + a.fmtNum(r.totais.rap) + pr, Font.semiboldSystemFont(14), Color.white());
  if (r.totais.comValue) texto(w, 'Value ' + a.fmtNum(r.totais.value) + pv, Font.systemFont(12), Color.white());
  texto(w, rodapeContagem(r) + ' · ' + horaDados(r), Font.systemFont(11), Color.white());
}

function montar(r, cfg) {
  const familia = config.widgetFamily || 'large';
  const w = new ListWidget();
  // r.minutos: a fila de anúncios ligada pede a próxima atualização mais cedo.
  w.refreshAfterDate = new Date(Date.now() + (r.minutos || cfg.WIDGET_ATUALIZAR_MIN) * 60000);
  // v7.3.1: o Scriptable novo tirou o "When Interacting" (o toque só abria o
  // app). O link roda o próprio script, como o toque na notificação.
  try {
    w.url = 'scriptable:///run/' + encodeURIComponent(Script.name()) + '?de=widget';
  } catch (e) {
    // sem o link: o toque segue o padrão do Scriptable
  }
  if (familia.indexOf('accessory') === 0) {
    bloqueio(w, r, familia);
    return w;
  }
  w.backgroundColor = C.fundo;
  meusItens(w, r, familia);
  return w;
}

module.exports = { montar, agrupar, MAX_ITENS };
