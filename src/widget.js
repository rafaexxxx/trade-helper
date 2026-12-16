// Widgets da tela inicial (grande, médio, pequeno) e da tela bloqueada.
// A variação mostrada é sempre a de ~24h. O widget não grava a "última consulta",
// só alimenta o histórico por hora.
// v8.15.0 (protótipo W2): os três tamanhos seguem o mesmo desenho: o RAP grande no
// topo (com a variação de 24h) e uma lista de itens com as colunas RAP, Value e 24h.
// A coluna Value só existe quando algum item tem value. Item em hold leva só a
// etiqueta lilás "hold" (sem texto de tempo desde a v8.18.2).
// Só o tema OLED: os temas claro/iphone/vidro do campo Parameter saíram (quem
// tinha um deles salvo cai no OLED, o campo é ignorado).
const a = require('analise');

// Paleta: sempre OLED (fundo preto puro, independe do tema do painel e do
// modo claro/escuro do iPhone).
const P = {
  fundo: '#000000',
  cartao: '#0e0e10',
  cartaoBorda: '#2a2a2e',
  linha: '#232327',
  rotulo: '#8e8e93',
  texto: '#f5f5f7',
  rap: '#9fb0ff',
  hold: '#b8a6ff', // K1: o lilás do hold, igual ao do app
  apagado: '#8e8e93',
  pos: '#7ee0ae',
  neg: '#ff8fa3',
  warn: '#ff9f5a', // v8.8.0: laranja do app (era creme/amarelo); hold agora é lilás (rap)
};

const CORES = {
  fundo: new Color(P.fundo),
  linha: new Color(P.linha),
  rotulo: new Color(P.rotulo),
  texto: new Color(P.texto),
  rap: new Color(P.rap),
  apagado: new Color(P.apagado),
  pos: new Color(P.pos),
  neg: new Color(P.neg),
  warn: new Color(P.warn),
};

// Cores das peças do pequeno e do médio (e das etiquetas dos três).
const K = {
  fg: CORES.texto,
  sub: CORES.rotulo,
  pos: CORES.pos,
  neg: CORES.neg,
  negFundo: new Color('#2a1218'),
  rap: CORES.rap,
  hold: new Color(P.hold),
  holdFundo: new Color(P.hold, 0.2),
  veu: new Color('#000000', 0.6),
  cadeado: new Color(P.hold),
};

// Size pode não existir em algum contexto; sem ele, seguimos sem.
function tam(w, h) {
  return typeof Size !== 'undefined' ? new Size(w, h) : null;
}

// Fundo preto puro, sem degradê.
function aplicarFundo(w) {
  w.backgroundColor = CORES.fundo;
}

function hora(ms) {
  const d = new Date(ms);
  const z = (x) => String(x).padStart(2, '0');
  return z(d.getHours()) + ':' + z(d.getMinutes());
}

function texto(pilha, conteudo, fonte, cor, escala) {
  const t = pilha.addText(conteudo);
  t.font = fonte;
  t.textColor = cor;
  t.lineLimit = 1;
  t.minimumScaleFactor = escala || 0.6;
  return t;
}

function rotulo(pilha, conteudo, cor) {
  return texto(pilha, conteudo, Font.semiboldSystemFont(10), cor || CORES.rotulo);
}

// Variação com seta: "▲ 2,1%".
function textoVar(p) {
  return (p > 0 ? '▲ ' : p < 0 ? '▼ ' : '') + a.fmtPct(Math.abs(p));
}

function corVarK(p) {
  return p > 0 ? K.pos : p < 0 ? K.neg : K.sub;
}

function divisoria(pilha) {
  const s = pilha.addStack();
  s.layoutHorizontally();
  s.addSpacer();
  s.backgroundColor = CORES.linha;
  const t = tam(0, 1);
  if (t) s.size = t;
}

function detalhe(i) {
  if (i.projected) return { t: 'projected', cor: CORES.neg };
  // v6.14.1: "sem value" saiu (o "—" no value já diz isso). Item sem demanda e
  // sem tendência no Rolimon's fica sem esta parte.
  const partes = [];
  if (i.demanda >= 0) partes.push(a.demandaCurta(i.demanda));
  if (i.tendencia >= 0) partes.push(a.tendenciaCurta(i.tendencia));
  // v8.8.0: demanda ruim em vermelho (igual ao app).
  const cor = i.demanda === 0 || i.tendencia === 0 ? CORES.neg : CORES.apagado;
  return { t: partes.join(' · '), cor };
}

// Variação do RAP deste item em relação ao retrato base (~24h). null se não houver.
function varRap(i, base) {
  const p = base && base.itens ? base.itens[i.uaid] : null;
  if (!p || !p.rap) return null;
  return ((i.rap - p.rap) / p.rap) * 100;
}

// Nome longo vira a sigla do Rolimon's (quando existir).
function nomeCurto(i, limite) {
  return i.nome.length > limite && i.sigla ? i.sigla : i.nome;
}

function rotuloPeriodo(c, agora) {
  if (!c.base) return '24h';
  return agora - c.base.data >= 23 * 3600000 ? '24h' : 'desde ' + hora(c.base.data);
}

// DD-2: hora DOS DADOS (api.carregarTudo: origem.dadosEm), não a hora em que o
// widget rodou. Cache antigo com mais de 30 min: "!" na frente e vermelho-suave.
function horaDados(r) {
  const og = (r.diag && r.diag.origem) || {};
  const em = og.dadosEm > 0 ? og.dadosEm : r.agora;
  const velho = !!og.dadosVelhos;
  return { txt: (velho ? '! ' : '') + hora(em), hora: hora(em), velho, cor: velho ? K.neg : K.sub };
}

function cabecalho(pilha, r, tamanho) {
  const s = pilha.addStack();
  s.layoutHorizontally();
  s.bottomAlignContent();
  texto(s, r.usuario.nome, Font.boldSystemFont(tamanho), CORES.texto);
  s.addSpacer();
  const h = horaDados(r);
  texto(s, (h.velho ? '! ' : '') + 'dados das ' + h.hora, Font.systemFont(10), h.velho ? K.neg : CORES.apagado);
}

// v6.2.3: quantas cópias estão em hold (não podem ser trocadas agora).
function qtdHold(r) {
  return r.itens.filter((i) => i.hold).length;
}

// "12 itens · 3 hold · 1 alerta". O hold só aparece quando há algum.
function rodapeContagem(r) {
  const n = r.riscos.length;
  const h = qtdHold(r);
  return r.totais.qtd + ' itens · ' + (h ? h + ' hold · ' : '') + n + (n === 1 ? ' alerta' : ' alertas');
}

// ---------- Peças comuns (W2) ----------
const DIA_MS = 86400000;

// v8.18.2: sem texto de tempo no hold: só a etiqueta "hold".
function textoHold() {
  return 'hold';
}

// v8.26 (GL-8): mesma cor do app: alerta grave vermelho, o resto laranja.
function corAlerta(motivos) {
  return motivos.some((m) => m.grav === 'alta') ? CORES.neg : CORES.warn;
}

// Etiqueta lilás do hold.
function etiquetaHold(pilha, txt) {
  const s = pilha.addStack();
  s.backgroundColor = K.holdFundo;
  s.cornerRadius = 4;
  s.setPadding(1, 4, 1, 4);
  texto(s, txt, Font.heavySystemFont(10), K.hold, 0.8);
}

// SF Symbol do iPhone pintado na cor pedida (sem o símbolo, segue sem ele).
function simbolo(pilha, nome, px, cor) {
  if (typeof SFSymbol === 'undefined') return null;
  try {
    const s = SFSymbol.named(nome);
    if (!s) return null;
    s.applyFont(Font.boldSystemFont(px));
    const im = pilha.addImage(s.image);
    const t = tam(px, px);
    if (t) im.imageSize = t;
    im.tintColor = cor;
    return im;
  } catch (e) {
    return null;
  }
}

// Selo vermelho com o número de alertas (todo risco conta, como na v6.3). Sem alerta, nada.
// v8.26.3 (WG-R2): vermelho só com alerta grave; senão laranja (mesma cor do texto de alerta).
function seloAlerta(pilha, riscos) {
  const n = riscos ? riscos.length : 0;
  if (!n) return;
  const c = corAlerta(riscos.flatMap((x) => x.motivos));
  const s = pilha.addStack();
  s.layoutHorizontally();
  s.centerAlignContent();
  s.backgroundColor = c === CORES.neg ? K.negFundo : new Color(P.warn, 0.18);
  s.cornerRadius = 8;
  s.setPadding(2, 6, 2, 6);
  s.spacing = 3;
  simbolo(s, 'exclamationmark.triangle.fill', 9, c);
  texto(s, String(n), Font.boldSystemFont(10), c, 1);
}

// Foto do item em hold: apagada por um véu e com um cadeado no canto, tudo
// desenhado numa imagem só (pilhas não ficam umas por cima das outras).
function fotoApagada(img) {
  if (!img || typeof DrawContext === 'undefined' || typeof Rect === 'undefined' || typeof Size === 'undefined') return img;
  try {
    const S = 96;
    const ctx = new DrawContext();
    ctx.size = new Size(S, S);
    ctx.opaque = false;
    ctx.respectScreenScale = true;
    ctx.drawImageInRect(img, new Rect(0, 0, S, S));
    ctx.setFillColor(K.veu);
    ctx.fillRect(new Rect(0, 0, S, S));
    const b = 36;
    const x = S - b - 2;
    const y = S - b - 2;
    if (typeof Path !== 'undefined') {
      const p = new Path();
      p.addRoundedRect(new Rect(x, y, b, b), 10, 10);
      ctx.addPath(p);
      ctx.setFillColor(K.cadeado);
      ctx.fillPath();
    }
    if (typeof SFSymbol !== 'undefined') {
      const s = SFSymbol.named('lock.fill');
      if (s) {
        s.applyFont(Font.boldSystemFont(22));
        ctx.drawImageInRect(s.image, new Rect(x + 9, y + 7, b - 18, b - 14));
      }
    }
    return ctx.getImage();
  } catch (e) {
    return img;
  }
}

// Foto que o widget mostra (a do hold sai apagada). Feita uma vez por atualização.
function criarFotos(r) {
  const cache = {};
  return function (i) {
    const id = String(i.assetId);
    if (!(id in cache)) {
      const img = r.imagens[id] || null;
      cache[id] = i.hold ? fotoApagada(img) : img;
    }
    return cache[id];
  };
}

// Value total igual ao RAP total (ex.: nenhum item com value) não é mostrado.
// v8.13.0 (PF-1): Value total = value dos itens com value + RAP dos sem value (igual ao Perfil).
function valorTotal(r) {
  return r.totais.value;
}

// Topo (W2): o RAP grande com a variação de 24h; à direita, o que o tamanho
// pedir (o Value total no grande, a hora e os alertas no médio e no pequeno).
function topoRap(w, r, c, o) {
  const t = w.addStack();
  t.layoutHorizontally();
  t.bottomAlignContent();
  const bloco = t.addStack();
  bloco.layoutVertically();
  if (o.rotulo) rotulo(bloco, 'RAP');
  const l = bloco.addStack();
  l.layoutHorizontally();
  l.bottomAlignContent();
  l.spacing = 6;
  texto(l, o.abrev ? a.abreviar(r.totais.rap) : a.fmtNum(r.totais.rap), Font.heavySystemFont(o.fonte), K.fg, 0.6);
  const v = c.var && c.var.rap && c.var.rap.pct != null ? c.var.rap.pct : null;
  const lado = l.addStack();
  lado.setPadding(0, 0, 3, 0);
  if (v != null) texto(lado, textoVar(v) + (o.periodo ? ' em ' + rotuloPeriodo(c, r.agora) : ''), Font.semiboldSystemFont(o.fv), corVarK(v), 0.8);
  t.addSpacer();
  const d = t.addStack();
  d.layoutHorizontally();
  d.centerAlignContent();
  d.spacing = 6;
  d.setPadding(0, 0, 3, 0);
  if (o.value && r.totais.comValue) {
    const vb = d.addStack();
    vb.layoutVertically();
    rotulo(vb, 'Value');
    texto(vb, a.fmtNum(valorTotal(r)), Font.boldSystemFont(15), K.fg, 0.7);
  }
  seloAlerta(d, r.riscos);
  if (o.hora) {
    const h = horaDados(r);
    texto(d, h.txt, Font.semiboldSystemFont(11), h.cor, 0.8);
  }
}

// Coluna de número, alinhada à direita, com largura fixa.
function coluna(pilha, larg, txt, fonte, cor) {
  const s = pilha.addStack();
  s.layoutHorizontally();
  s.addSpacer();
  texto(s, txt, fonte, cor, 0.7);
  const t = tam(larg, 0);
  if (t) s.size = t;
}

// Cabeçalho da tabela: "Item · N" e os rótulos das colunas.
// o = { larg: { rap, val, var }, valor: bool, nome: bool, titulo }
function cabTabela(w, o) {
  const s = w.addStack();
  s.layoutHorizontally();
  s.spacing = 6;
  if (o.nome) {
    // Recuo da foto, para o título ficar sobre o nome e não sobre a miniatura.
    if (o.img) {
      const re = s.addStack();
      const t = tam(o.img, 0);
      if (t) re.size = t;
    }
    rotulo(s, o.titulo);
  }
  s.addSpacer();
  coluna(s, o.larg.rap, 'RAP', Font.semiboldSystemFont(10), K.sub);
  if (o.valor) coluna(s, o.larg.val, 'Value', Font.semiboldSystemFont(10), K.sub);
  coluna(s, o.larg.var, '24h', Font.semiboldSystemFont(10), K.sub);
}

// Linha da tabela: [foto] nome (e a etiqueta de hold) ...... RAP  Value  24h
// o = { foto, img, fonte, nome, limiteNome, detalhe, valor, abrev, larg, base, r }
function linhaTabela(w, i, o) {
  const s = w.addStack();
  s.layoutHorizontally();
  s.centerAlignContent();
  s.spacing = 6;
  const im = o.img ? o.foto(i) : null;
  if (im) {
    const wi = s.addImage(im);
    const t = tam(o.img, o.img);
    if (t) wi.imageSize = t;
    wi.cornerRadius = Math.round(o.img * 0.26);
  }
  const cinza = !!i.hold;
  if (o.nome) {
    const meio = s.addStack();
    meio.layoutVertically();
    texto(meio, o.limiteNome ? nomeCurto(i, o.limiteNome) : i.nome, Font.mediumSystemFont(o.fonte), cinza ? K.sub : K.fg, 0.75);
    if (i.hold) {
      etiquetaHold(meio, textoHold(i, o.r));
    } else if (o.detalhe) {
      const d = detalhe(i);
      if (d.t) texto(meio, d.t, Font.systemFont(10), d.cor, 0.8);
    }
  }
  s.addSpacer();
  const num = (n) => (o.abrev ? a.abreviar(n) : a.fmtNum(n));
  coluna(s, o.larg.rap, num(i.rap), Font.boldSystemFont(o.fonte), K.rap);
  if (o.valor) coluna(s, o.larg.val, i.value != null ? num(i.value) : '—', Font.semiboldSystemFont(o.fonte), cinza ? K.sub : K.fg);
  const vr = varRap(i, o.base);
  if (vr != null) coluna(s, o.larg.var, a.fmtVar(vr),Font.semiboldSystemFont(Math.max(10, o.fonte - 1)), corVarK(vr));
  else coluna(s, o.larg.var, '—', Font.semiboldSystemFont(Math.max(10, o.fonte - 1)), K.sub);
}

// ---------- Grande ----------
function grande(w, r, cfg) {
  const c = r.comparacoes.dia;
  const foto = criarFotos(r);
  cabecalho(w, r, 15);
  w.addSpacer(6);

  topoRap(w, r, c, { fonte: 32, fv: 12, rotulo: true, value: true, periodo: true });
  w.addSpacer(9);

  const h = qtdHold(r);
  const o = {
    foto, r, base: c.base, img: 26, fonte: 12, nome: true, detalhe: true, valor: !!r.totais.comValue,
    larg: { rap: 54, val: 54, var: 46 },
    limiteNome: 20,
    titulo: 'Item · ' + r.totais.qtd + ' no total' + (h ? ' · ' + h + ' em hold' : ''),
  };
  cabTabela(w, o);
  w.addSpacer(5);

  const lista = r.itens.slice(0, cfg.WIDGET_MAX_ITENS_GRANDE);
  lista.forEach((i, k) => {
    if (k) w.addSpacer(6);
    linhaTabela(w, i, o);
  });
  if (r.itens.length > lista.length) {
    w.addSpacer(4);
    texto(w, '+ ' + (r.itens.length - lista.length) + ' itens no app', Font.systemFont(10), CORES.apagado);
  }

  w.addSpacer(8);
  divisoria(w);
  w.addSpacer(6);

  // Rodapé ocupa o espaço que sobra quando há poucos itens.
  const livres = Math.max(0, cfg.WIDGET_MAX_ITENS_GRANDE - lista.length);
  const per = rotuloPeriodo(c, r.agora);
  const nMud = c.mudancas ? c.mudancas.length : null;

  // v6.3: "Alertas" mostra só como o item é (projected, demanda, tendência,
  // RAP longe do value). Quedas de preço ficam só em "Mudanças".
  const alertas = r.riscos
    .map((x) => ({ item: x.item, motivos: x.motivos.filter((m) => !m.queda) }))
    .filter((x) => x.motivos.length);

  if (livres < 2) {
    const resumo = 'Alertas ' + alertas.length + ' · Mudanças ' + per + ' ' + (nMud == null ? '—' : nMud);
    texto(w, resumo, Font.systemFont(11), alertas.length ? corAlerta(alertas.map((x) => x.motivos).flat()) : CORES.apagado);
  } else {
    const maxLinhas = Math.min(3, Math.floor(livres / 2) + 1);
    rotulo(w, 'Alertas ' + alertas.length);
    if (!alertas.length) texto(w, 'Nenhum alerta', Font.systemFont(11), CORES.apagado);
    for (const x of alertas.slice(0, maxLinhas)) {
      texto(w, x.item.nome + ': ' + x.motivos.map((m) => m.texto).join(', '), Font.systemFont(11), corAlerta(x.motivos), 0.8);
    }
    w.addSpacer(6);
    rotulo(w, 'Mudanças ' + per + (nMud == null ? '' : ' ' + nMud));
    if (nMud == null) texto(w, 'Histórico em formação', Font.systemFont(11), CORES.apagado);
    else if (!nMud) texto(w, 'Nada relevante', Font.systemFont(11), CORES.apagado);
    for (const m of (c.mudancas || []).slice(0, maxLinhas)) {
      const primeira = m.mudancas[0];
      const cor = primeira.dir === 'sobe' ? CORES.pos : primeira.dir === 'desce' ? CORES.neg : CORES.apagado;
      texto(w, m.item.nome + ': ' + primeira.texto, Font.systemFont(11), cor, 0.8);
    }
  }
  w.addSpacer();
}

// ---------- Médio (W2: RAP no topo e os 4 maiores itens em tabela) ----------
const MAX_ITENS_MEDIO = 3;
const MAX_ITENS_PEQUENO = 3;

function medio(w, r) {
  const c = r.comparacoes.dia;
  const foto = criarFotos(r);
  topoRap(w, r, c, { fonte: 27, fv: 11, rotulo: false, value: true, hora: true, periodo: true });
  w.addSpacer(5);
  const lista = r.itens.slice(0, MAX_ITENS_MEDIO);
  if (!lista.length) {
    texto(w, 'Nenhum item no inventário', Font.systemFont(12), K.sub);
    w.addSpacer();
    return;
  }
  const o = {
    foto, r, base: c.base, img: 20, fonte: 11, nome: true, limiteNome: 22, valor: !!r.totais.comValue,
    larg: { rap: 54, val: 54, var: 46 },
    titulo: 'Item',
  };
  cabTabela(w, o);
  w.addSpacer(3);
  lista.forEach((i, k) => {
    if (k) w.addSpacer(3);
    linhaTabela(w, i, o);
  });
  w.addSpacer();
}

// ---------- Pequeno (W2: RAP no topo e os 3 maiores itens: foto, RAP e 24h) ----------
function pequeno(w, r) {
  const c = r.comparacoes.dia;
  const foto = criarFotos(r);
  const topo = w.addStack();
  topo.layoutHorizontally();
  topo.centerAlignContent();
  const hd = horaDados(r);
  texto(topo, hd.txt, Font.semiboldSystemFont(10), hd.cor);
  topo.addSpacer();
  seloAlerta(topo, r.riscos);
  w.addSpacer(2);
  const rap = r.itens.length ? a.abreviar(r.totais.rap) : '—';
  texto(w, rap, Font.heavySystemFont(30), K.fg, 0.6);
  const v = c.var && c.var.rap && c.var.rap.pct != null ? c.var.rap.pct : null;
  const l = w.addStack();
  l.layoutHorizontally();
  l.spacing = 4;
  texto(l, 'RAP', Font.semiboldSystemFont(10), K.sub, 0.8);
  if (v != null) texto(l, textoVar(v), Font.semiboldSystemFont(10), corVarK(v), 0.8);
  w.addSpacer();
  const o = {
    foto, r, base: c.base, img: 20, fonte: 11, nome: false, valor: false, abrev: true,
    larg: { rap: 44, var: 46 },
  };
  r.itens.slice(0, MAX_ITENS_PEQUENO).forEach((i, k) => {
    if (k) w.addSpacer(3);
    linhaTabela(w, i, o);
  });
}

// ---------- Tela bloqueada (o iOS deixa monocromático) ----------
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
  if (r.totais.comValue) texto(w, 'Value ' + a.fmtNum(valorTotal(r)) + pv, Font.systemFont(12), Color.white());
  texto(w, rodapeContagem(r) + ' · ' + horaDados(r).txt, Font.systemFont(11), Color.white());
}

function montar(r, cfg) {
  const familia = config.widgetFamily || 'large';
  const w = new ListWidget();
  w.refreshAfterDate = new Date(Date.now() + cfg.WIDGET_ATUALIZAR_MIN * 60000);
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

  aplicarFundo(w);
  if (familia === 'small') {
    w.setPadding(12, 12, 12, 12);
    pequeno(w, r);
  } else if (familia === 'medium') {
    w.setPadding(10, 12, 10, 12);
    medio(w, r);
  } else {
    w.setPadding(16, 16, 14, 16);
    grande(w, r, cfg);
  }
  return w;
}

module.exports = { montar };
