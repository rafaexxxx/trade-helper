// Diário de trades (v6.1): detecção automática + "lucro até hoje".
// Painel e widget comparam os itens da conta principal (uaids do Rolimon's)
// com a consulta anterior. Se algo saiu E algo entrou, nasce uma pergunta
// pendente ("Você fez esta trade?"); quem pergunta é o painel, no topo do
// Inventário. Só saiu ou só entrou (compra, venda, presente) não pergunta.
// Tudo fica no arquivo dados/diario.json, só neste iPhone.
//
// v6.14: a trade pode aparecer partida em consultas diferentes (o painel vê o
// item sair e só a consulta seguinte, ou o widget, vê o novo chegar). A metade
// sem par vira "solto" e espera cfg.DIARIO_JANELA_H horas pela outra:
// - consulta com os dois lados → pergunta só com ela (os soltos seguem esperando);
// - um lado só + solto do outro lado → pergunta nova juntando tudo;
// - um lado só, sem solto do outro, mas com pergunta aberta dentro da janela →
//   o item atrasado entra na pergunta aberta mais recente;
// - senão vira solto; passou da janela, some em silêncio.
// Item que entrou solto e saiu de novo (comprou e revendeu) se anula.
//
// Formato do arquivo:
// { userId, seq,
//   ref: { data, itens: { uaid: assetId } },        // inventário da última consulta
//   sumidos: { uaid: data },                         // saíram (48h): se voltarem, era falha
//   soltos: { saiu: { uaid: it+d }, entrou: { uaid: it+d } },  // sem par (janela)
//   pendentes: [{ id, data, origem, partes, saiu: [it], entrou: [it] }],
//   trades:    [{ id, data, confirmadaEm, userId, saiu: [it], entrou: [it], robux }] }
// it = { u: uaid, a: assetId, n: nome, v: value base na hora (guardado, não aparece) }
// d = quando o solto foi visto; partes = em quantas consultas a pergunta foi montada.
// robux = o que caiu (+) ou saiu (−) da conta, como a pessoa digitou.

const cfg = require('config');

const ARQ = 'diario';
const MAX_PENDENTES = 10;
const MAX_TRADES = 500;
const MAX_ITENS_EVENTO = 40;
const MAX_SOLTOS = 40;
const SUMIDOS_HORAS = 48;
const MAX_ROBUX = 100000000;

function janelaH() {
  const h = Number(cfg.DIARIO_JANELA_H);
  return h > 0 ? h : 24;
}

const obj = (x) => (x && typeof x === 'object' && !Array.isArray(x) ? x : {});

// DD-1: estado = 'ok' | 'ausente' | 'recuperado' (veio do .tmp/.bak) | 'corrompido'
// (arquivo e cópias ilegíveis). Com 'corrompido' o Diário NUNCA grava (gravar lança
// erro), para não trocar as trades por uma lista vazia.
function ler(store) {
  const lido = store.lerSeguro ? store.lerSeguro(ARQ) : { estado: 'ok', dados: store.ler(ARQ) };
  const d = obj(lido.dados);
  const s = obj(d.soltos);
  const a = obj(d.arquivo);
  return {
    userId: d.userId || null,
    seq: Number(d.seq) || 0,
    ref: d.ref && d.ref.itens ? d.ref : null,
    sumidos: obj(d.sumidos),
    soltos: { saiu: obj(s.saiu), entrou: obj(s.entrou) },
    pendentes: Array.isArray(d.pendentes) ? d.pendentes : [],
    trades: Array.isArray(d.trades) ? d.trades : [],
    // DD-16: trades cortadas pelo limite de MAX_TRADES (só a soma, para o "Tudo").
    arquivo: { n: Number(a.n) || 0, lucro: Number(a.lucro) || 0, dou: Number(a.dou) || 0 },
    estado: lido.estado,
    de: lido.de || null,
  };
}

function gravar(store, d) {
  if (d.estado === 'corrompido') {
    throw new Error('diario.json ilegível (e a cópia também): nada foi gravado para não apagar as trades');
  }
  const salvar = {
    userId: d.userId, seq: d.seq, ref: d.ref, sumidos: d.sumidos,
    soltos: d.soltos, pendentes: d.pendentes, trades: d.trades,
  };
  if (d.arquivo && d.arquivo.n) salvar.arquivo = d.arquivo;
  store.gravar(ARQ, salvar);
}

// DD-16: passou de MAX_TRADES, as mais antigas saem da lista, mas a soma delas
// (lucro pelo value guardado na hora, que é o que sobra) fica em d.arquivo.
function cortarTrades(d) {
  if (d.trades.length <= MAX_TRADES) return;
  const fora = d.trades.slice(0, d.trades.length - MAX_TRADES);
  d.trades = d.trades.slice(-MAX_TRADES);
  const soma = (l) => (Array.isArray(l) ? l : []).reduce((s, x) => s + (x && typeof x.v === 'number' ? x.v : 0), 0);
  for (const t of fora) {
    if (t.userId !== d.userId) continue;
    d.arquivo.n += 1;
    d.arquivo.lucro += soma(t.entrou) - soma(t.saiu) + (Number(t.robux) || 0);
    d.arquivo.dou += soma(t.saiu);
  }
}

// DD-1 (item 4): o widget NÃO grava o diario.json (era a corrida com o app).
// Ele só guarda o inventário que viu em dados/diario_fila.json; o app, ao abrir,
// passa cada retrato da fila pela mesma detecção (com a data do widget) antes do
// seu, grava o diario.json uma vez e apaga a fila.
// Formato: { userId, lista: [{ d: ms, i: { uaid: [assetId, nome, value] } }] }
const ARQ_FILA = 'diario_fila';
const MAX_FILA = 24;

function lerFila(store, userId) {
  const f = obj(store.ler(ARQ_FILA));
  if (f.userId !== userId || !Array.isArray(f.lista)) return [];
  return f.lista.filter((x) => x && typeof x.d === 'number' && x.i && typeof x.i === 'object');
}

function guardarNaFila(store, userId, atual, porUaid, agora) {
  const lista = lerFila(store, userId);
  // Igual ao último retrato (ou, sem fila, ao último do app): nada a guardar.
  let antes = null;
  if (lista.length) antes = lista[lista.length - 1].i;
  else {
    const d = ler(store);
    if (d.ref && d.userId === userId) antes = d.ref.itens;
  }
  if (antes) {
    const ka = Object.keys(antes);
    const kb = Object.keys(atual);
    if (ka.length === kb.length && kb.every((u) => u in antes)) return 'widget: sem mudança';
  }
  const i = {};
  for (const u of Object.keys(atual)) {
    const it = porUaid[u];
    i[u] = [Number(atual[u]), it ? it.nome : null, it && typeof it.valorEfetivo === 'number' ? it.valorEfetivo : null];
  }
  lista.push({ d: agora, i });
  store.gravar(ARQ_FILA, { userId, lista: lista.slice(-MAX_FILA) });
  return 'widget: guardou para o app (' + Math.min(lista.length, MAX_FILA) + ' na fila)';
}

// Nome e value base de um item pelo catálogo do Rolimon's
// (value; sem value = RAP). null quando o item não está no catálogo.
function doCatalogo(rolimons, assetId) {
  const r = rolimons ? rolimons[String(assetId)] : null;
  if (!Array.isArray(r)) return null;
  const value = typeof r[3] === 'number' && r[3] > 0 ? r[3] : null;
  const rap = typeof r[2] === 'number' && r[2] >= 0 ? r[2] : null;
  return { n: r[0] || null, v: value != null ? value : rap };
}

function itemDoEvento(uaid, assetId, porUaid, rolimons) {
  const i = porUaid[uaid];
  if (i) return { u: uaid, a: Number(i.assetId), n: i.nome, v: i.valorEfetivo };
  const c = doCatalogo(rolimons, assetId);
  return { u: uaid, a: Number(assetId), n: (c && c.n) || 'Item ' + assetId, v: c ? c.v : null };
}

// Compara o inventário de agora com o da última consulta.
// dados = resultado de api.carregarTudo; itens/fonte = analise.montarItens.
// Retorna um resumo curto para o Diagnóstico (nunca lança erro de propósito).
function detectar(store, dados, itens, fonte, agora, origem) {
  const userId = dados.usuario ? dados.usuario.id : null;
  if (!userId) return 'pulou: sem usuário';
  if (fonte !== 'rolimons' || !dados.jogador) return "pulou: itens não vieram do Rolimon's";
  if (dados.origem.jogador === 'cache-antigo') return 'pulou: itens de um cache antigo';
  if (dados.jogador.privado) return 'pulou: inventário privado no Rolimon\'s';

  const atual = {};
  const porUaid = {};
  for (const i of itens) {
    atual[i.uaid] = i.assetId;
    porUaid[i.uaid] = i;
  }

  // DD-1: o widget só deixa o retrato na fila; quem grava o diario.json é o app.
  if (origem === 'widget') return guardarNaFila(store, userId, atual, porUaid, agora);

  const d = ler(store);
  if (d.estado === 'corrompido') {
    return 'BLOQUEADO: diario.json ilegível (e a cópia .bak também); nada gravado para não apagar as trades';
  }

  // Retratos que o widget deixou desde a última abertura, em ordem de data.
  const fila = lerFila(store, userId).sort((x, y) => x.d - y.d);
  const resumos = [];
  for (const f of fila) {
    if (!(f.d < agora)) continue;
    if (d.ref && d.userId === userId && !(f.d > d.ref.data)) continue;
    const fAtual = {};
    const fPor = {};
    for (const u of Object.keys(f.i)) {
      const x = Array.isArray(f.i[u]) ? f.i[u] : [f.i[u]];
      fAtual[u] = x[0];
      if (x[1]) fPor[u] = { assetId: x[0], nome: x[1], valorEfetivo: x[2] };
    }
    const r = aplicar(d, userId, fAtual, fPor, dados.rolimons, f.d, 'widget');
    if (r !== 'sem mudança') resumos.push('widget: ' + r);
  }
  resumos.push(aplicar(d, userId, atual, porUaid, dados.rolimons, agora, origem));
  gravar(store, d);
  if (fila.length) {
    try {
      store.apagar(ARQ_FILA);
    } catch (e) {
      // fica a fila: os retratos já usados são pulados pela data na próxima vez
    }
  }
  let resumo = resumos.join(' | ');
  if (d.estado === 'recuperado') resumo = 'recuperado da cópia (' + d.de + ') · ' + resumo;
  return resumo;
}

// Uma consulta (do app ou um retrato do widget) aplicada ao estado d, sem gravar.
// Retorna o resumo para o Diagnóstico.
function aplicar(d, userId, atual, porUaid, rolimons, agora, origem) {
  // Primeira vez (ou outra conta principal): só fotografa o inventário.
  if (!d.ref || d.userId !== userId) {
    d.userId = userId;
    d.ref = { data: agora, itens: atual };
    d.sumidos = {};
    d.soltos = { saiu: {}, entrou: {} };
    d.pendentes = [];
    return 'começou a acompanhar (' + Object.keys(atual).length + ' itens)';
  }

  // Esquece os "sumidos" antigos e os soltos de fora da janela.
  const limite = agora - SUMIDOS_HORAS * 3600000;
  for (const u of Object.keys(d.sumidos)) if (!(d.sumidos[u] >= limite)) delete d.sumidos[u];
  const limJanela = agora - janelaH() * 3600000;
  let expirados = 0;
  for (const lado of ['saiu', 'entrou']) {
    for (const u of Object.keys(d.soltos[lado])) {
      const x = d.soltos[lado][u];
      if (!x || !(x.d >= limJanela)) { delete d.soltos[lado][u]; expirados++; }
    }
  }

  const antes = d.ref.itens;
  let saiu = Object.keys(antes).filter((u) => !(u in atual));
  let entrou = Object.keys(atual).filter((u) => !(u in antes));

  // Item que tinha sumido (falha do Rolimon's) e voltou não conta como "entrou".
  const voltaram = entrou.filter((u) => u in d.sumidos);
  for (const u of voltaram) { delete d.sumidos[u]; delete d.soltos.saiu[u]; }
  entrou = entrou.filter((u) => voltaram.indexOf(u) < 0);

  // Item que entrou solto e saiu de novo (comprou e revendeu): um anula o outro.
  const idaVolta = saiu.filter((u) => u in d.soltos.entrou);
  for (const u of idaVolta) delete d.soltos.entrou[u];
  saiu = saiu.filter((u) => idaVolta.indexOf(u) < 0);

  // Pergunta cujos itens "saídos" voltaram ao inventário: era falha, some sozinha.
  const antesPend = d.pendentes.length;
  d.pendentes = d.pendentes.filter((p) => !p.saiu.some((x) => x.u in atual));
  const canceladas = antesPend - d.pendentes.length;

  // Todo item que sai fica 48h em "sumidos": se voltar, era falha do Rolimon's.
  for (const u of saiu) d.sumidos[u] = agora;

  const novosSaiu = saiu.map((u) => itemDoEvento(u, antes[u], porUaid, rolimons));
  const novosEntrou = entrou.map((u) => itemDoEvento(u, atual[u], porUaid, rolimons));
  const soltosSaiu = Object.keys(d.soltos.saiu).map((u) => d.soltos.saiu[u]);
  const soltosEntrou = Object.keys(d.soltos.entrou).map((u) => d.soltos.entrou[u]);
  const limpo = (x) => ({ u: x.u, a: x.a, n: x.n, v: x.v });

  const novaPergunta = (s, e, data, partes) => {
    d.seq += 1;
    d.pendentes.push({
      id: d.seq,
      data,
      origem,
      partes,
      saiu: s.slice(0, MAX_ITENS_EVENTO).map(limpo),
      entrou: e.slice(0, MAX_ITENS_EVENTO).map(limpo),
    });
    if (d.pendentes.length > MAX_PENDENTES) d.pendentes = d.pendentes.slice(-MAX_PENDENTES);
  };

  let resumo;
  if (saiu.length && entrou.length) {
    // Os dois lados na mesma consulta: pergunta só com eles (igual à v6.1).
    novaPergunta(novosSaiu, novosEntrou, agora, 1);
    resumo = 'nova pergunta: saíram ' + saiu.length + ', entraram ' + entrou.length;
  } else if (saiu.length || entrou.length) {
    const soSaiu = saiu.length > 0;
    const novos = soSaiu ? novosSaiu : novosEntrou;
    const outroLado = soSaiu ? soltosEntrou : soltosSaiu;
    const aberta = (() => {
      for (let k = d.pendentes.length - 1; k >= 0; k--) if (d.pendentes[k].data >= limJanela) return d.pendentes[k];
      return null;
    })();
    if (outroLado.length) {
      // A outra metade já estava esperando: junta os soltos dos dois lados com a consulta de agora.
      const usados = soltosSaiu.concat(soltosEntrou);
      const vistas = {};
      let data = agora;
      for (const x of usados) { vistas[x.d] = 1; if (x.d < data) data = x.d; }
      const partes = Object.keys(vistas).length + 1;
      novaPergunta(soltosSaiu.concat(soSaiu ? novos : []), soltosEntrou.concat(soSaiu ? [] : novos), data, partes);
      d.soltos = { saiu: {}, entrou: {} };
      resumo = 'nova pergunta juntando ' + partes + ' consultas: saíram ' + d.pendentes[d.pendentes.length - 1].saiu.length +
        ', entraram ' + d.pendentes[d.pendentes.length - 1].entrou.length;
    } else if (aberta) {
      // Item atrasado de uma trade que já gerou pergunta (ainda sem resposta).
      const lista = soSaiu ? aberta.saiu : aberta.entrou;
      const tem = {};
      for (const x of lista) tem[x.u] = 1;
      // Item da própria pergunta que "sai" logo depois de entrar é o recém-chegado que o
      // Rolimon's ainda não lista (o inventário do Roblox salvo venceu). Somar aqui fazia a
      // pergunta ser cancelada quando ele voltasse.
      for (const x of soSaiu ? aberta.entrou : aberta.saiu) tem[x.u] = 1;
      let somados = 0;
      for (const x of novos) {
        if (tem[x.u] || lista.length >= MAX_ITENS_EVENTO) continue;
        lista.push(limpo(x));
        somados++;
      }
      aberta.partes = (Number(aberta.partes) || 1) + 1;
      if (aberta.origem !== origem) aberta.origem = 'misto';
      resumo = 'somou ' + somados + (soSaiu ? ' saída(s)' : ' entrada(s)') + ' na pergunta #' + aberta.id;
    } else {
      // Fica esperando a outra metade (até a janela acabar).
      const alvo = soSaiu ? d.soltos.saiu : d.soltos.entrou;
      for (const x of novos) alvo[x.u] = Object.assign(limpo(x), { d: agora });
      const chaves = Object.keys(alvo).sort((p, q) => alvo[p].d - alvo[q].d);
      for (let k = 0; k < chaves.length - MAX_SOLTOS; k++) delete alvo[chaves[k]];
      resumo = 'só ' + (soSaiu ? 'saíram ' : 'entraram ') + novos.length + ' (esperando o par por até ' + janelaH() + 'h)';
    }
  } else {
    resumo = 'sem mudança';
  }
  if (voltaram.length) resumo += ' · ' + voltaram.length + ' voltaram';
  if (idaVolta.length) resumo += ' · ' + idaVolta.length + ' entraram e saíram';
  if (canceladas) resumo += ' · ' + canceladas + ' pergunta(s) cancelada(s)';
  const esperando = Object.keys(d.soltos.saiu).length + Object.keys(d.soltos.entrou).length;
  if (esperando) resumo += ' · ' + esperando + ' esperando par';
  if (expirados) resumo += ' · ' + expirados + ' sem par esquecido(s)';

  d.ref = { data: agora, itens: atual };
  return resumo;
}

// Resposta da pergunta: "sim" vira trade (com os Robux), "nao" só some.
function responder(store, id, sim, robux) {
  const d = ler(store);
  const k = d.pendentes.findIndex((p) => p.id === id);
  if (k < 0) return false;
  const p = d.pendentes.splice(k, 1)[0];
  if (sim) {
    let r = Math.round(Number(robux) || 0);
    if (Math.abs(r) > MAX_ROBUX) r = 0;
    d.trades.push({ id: p.id, data: p.data, confirmadaEm: Date.now(), userId: d.userId, saiu: p.saiu, entrou: p.entrou, robux: r });
    // v8.10: com trades à mão (datas antigas ou de hoje ao meio-dia), mantém a ordem por data.
    d.trades.sort((x, y) => x.data - y.data);
    cortarTrades(d);
  }
  gravar(store, d);
  return true;
}

// v8.10: trade antiga adicionada à mão (feita antes de o Diário existir).
// m = { data, robux, saiu: [{ a, v }], entrou: [{ a, v }] }, já lido da ponte.
// O nome vem do catálogo; v é o value que a pessoa deixou (o de hoje ou o da
// época). u é sintético ('m' + id + '-' + n): nunca é um uaid real, e a
// detecção automática não olha as trades. Retorna o id novo (ou lança erro).
function adicionarManual(store, rolimons, m) {
  const d = ler(store);
  if (!d.userId) throw new Error('o Diário ainda não começou nesta conta');
  const agora = Date.now();
  const data = Math.round(Number(m.data));
  if (!(data > Date.UTC(2006, 0, 1)) || data > agora + 86400000) throw new Error('data inválida');
  const limpa = (l) => (Array.isArray(l) ? l : []).slice(0, MAX_ITENS_EVENTO).filter((x) => {
    return x && /^\d{1,15}$/.test(String(x.a)) && Number(x.v) > 0 && Number(x.v) <= 1e11;
  });
  const saiu = limpa(m.saiu);
  const entrou = limpa(m.entrou);
  if (!saiu.length && !entrou.length) throw new Error('trade sem itens');
  // Lista cheia e a trade nova é mais antiga que todas: ela seria cortada na hora.
  if (d.trades.length >= MAX_TRADES && !d.trades.some((t) => t.data <= data)) throw new Error('limite de ' + MAX_TRADES + ' trades');
  let r = Math.round(Number(m.robux) || 0);
  if (Math.abs(r) > MAX_ROBUX) r = 0;
  d.seq += 1;
  const id = d.seq;
  let n = 0;
  const item = (x) => {
    const c = doCatalogo(rolimons, x.a);
    n += 1;
    return { u: 'm' + id + '-' + n, a: Number(x.a), n: (c && c.n) || 'Item ' + x.a, v: Math.round(Number(x.v)) };
  };
  d.trades.push({
    id, data, confirmadaEm: agora, userId: d.userId, manual: true,
    saiu: saiu.map(item), entrou: entrou.map(item), robux: r,
  });
  // A lista fica em ordem de data (a mais antiga primeiro), como as automáticas.
  d.trades.sort((p, q) => p.data - q.data);
  cortarTrades(d);
  gravar(store, d);
  return id;
}

function apagar(store, id) {
  const d = ler(store);
  const antes = d.trades.length;
  d.trades = d.trades.filter((t) => t.id !== id);
  if (d.trades.length === antes) return false;
  gravar(store, d);
  return true;
}

// Dados para a página: só da conta principal, com o value de HOJE de cada item
// (o value da hora fica no arquivo, sem aparecer). Item fora do catálogo fica
// com o value guardado.
function paraPagina(store, rolimons, userId) {
  const d = ler(store);
  const hoje = (it) => {
    const c = doCatalogo(rolimons, it.a);
    const v = c && c.v != null ? c.v : it.v;
    return { a: it.a, n: (c && c.n) || it.n, v: typeof v === 'number' ? v : 0, h: c && typeof c.v === 'number' ? c.v : null };
  };
  // v8.10 (placar): h = value de hoje pelo catálogo (sem value = RAP), ou null sem preço hoje.
  const guardado = (it) => {
    const c = doCatalogo(rolimons, it.a);
    return { a: it.a, n: (c && c.n) || it.n, v: typeof it.v === 'number' ? it.v : 0, h: c && typeof c.v === 'number' ? c.v : null };
  };
  const mesmaConta = d.userId === userId;
  return {
    comecou: !!d.ref && mesmaConta,
    // Arquivo e cópia ilegíveis: a tela avisa (não pode parecer um Diário vazio).
    ilegivel: d.estado === 'corrompido',
    // DD-16: soma das trades cortadas pelo limite (entra só no "Tudo" do placar).
    arquivo: mesmaConta && d.arquivo.n ? d.arquivo : null,
    pendentes: mesmaConta
      ? d.pendentes.map((p) => ({ id: p.id, data: p.data, origem: p.origem, partes: Number(p.partes) || 1, saiu: p.saiu.map(hoje), entrou: p.entrou.map(hoje) }))
      : [],
    trades: d.trades
      .filter((t) => t.userId === userId)
      .map((t) => (t.manual
        // v8.10: na trade à mão vale o value que a pessoa deixou (pode ser o da época).
        ? { id: t.id, data: t.data, manual: true, saiu: t.saiu.map(guardado), entrou: t.entrou.map(guardado), robux: t.robux || 0 }
        : { id: t.id, data: t.data, saiu: t.saiu.map(hoje), entrou: t.entrou.map(hoje), robux: t.robux || 0 }))
      .reverse(),
  };
}

// Ids dos itens do diário (para buscar as miniaturas).
function idsDaPagina(pag) {
  const ids = {};
  const pega = (l) => l.forEach((it) => (ids[String(it.a)] = 1));
  pag.pendentes.forEach((p) => { pega(p.saiu); pega(p.entrou); });
  pag.trades.slice(0, 30).forEach((t) => { pega(t.saiu); pega(t.entrou); });
  return Object.keys(ids);
}

// ---------- Página ----------
// v6.13 (Etapa 5, protótipo Q2): a pergunta fica no topo do Inventário, compacta
// (miniaturas do que saiu → do que entrou, a diferença e Sim / Não; Robux e os
// itens só no toque). O lucro e as trades saíram do fim do Inventário e moram
// numa tela cheia própria, aberta pelo menu ⋯ > Diário de trades (só na conta
// principal), no mesmo molde da tela do item.

// Lugar no topo do Inventário: o aviso de "salvo" e as perguntas.
function topo() {
  return '<div id="dia-ok" class="dia-ok oculto" role="status"></div><div id="dia-pend" class="dia-pend"></div>';
}

// Tela cheia do Diário (fica no fim do <body>, antes da tela do item).
function tela() {
  return (
    '<div id="tela-dia" class="ti oculto" role="dialog" aria-modal="true" aria-labelledby="td-nome">' +
    '<div class="ti-barra"><div class="ti-titulo"><b id="td-nome">Diário de trades</b></div>' +
    // v8.10 (protótipo T2): "+" redondo ao lado do título abre a trade antiga.
    '<button type="button" class="dm-mais" id="td-mais" aria-label="Adicionar trade antiga"><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">' +
    '<path d="M12 5v14M5 12h14" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/></svg></button></div>' +
    '<div class="ti-corpo" id="dia-secao"></div>' +
    '<div class="ti-pe"><button type="button" class="ti-voltar" id="td-voltar">‹ Voltar</button></div>' +
    '</div>' +
    // v8.10: tela cheia da trade antiga (data, Dou, Recebo; Voltar e Salvar embaixo).
    '<div id="tela-dman" class="ti oculto" role="dialog" aria-modal="true" aria-labelledby="dm-nome">' +
    '<div class="ti-barra"><div class="ti-titulo"><b id="dm-nome">Trade antiga</b></div></div>' +
    '<div class="ti-corpo" id="dm-corpo"></div>' +
    '<div class="ti-pe"><div class="dm-pe"><button type="button" class="ti-voltar" id="dm-voltar">‹ Voltar</button>' +
    '<button type="button" class="btn dm-salvar" id="dm-salvar">Salvar trade</button></div></div>' +
    '</div>'
  );
}

function css() {
  return `
/* ===== v8.29: Diário no visual P2 "Mosaico" (protótipo mosaico-diario.html) =====
   Moldura (--card) com blocos (--card2) colados a 6px; o resultado é um bloco
   cheio: verde (lucro), rosa (perda) ou neutro. Sem classes da lista de peças do
   G1 (o degrau de 4px) nas molduras do mosaico. */
.dia-num{font-family:var(--f-grifo,inherit);font-stretch:112%;font-weight:800;letter-spacing:-.01em;line-height:1.05;font-variant-numeric:tabular-nums;white-space:nowrap}
.dia-b0{display:block;width:100%;margin:0;padding:0;border:0;background:none;box-shadow:none;color:inherit;font:inherit;letter-spacing:0;text-align:left;text-transform:none;-webkit-tap-highlight-color:transparent}
.dia-b0:focus-visible,.dp-chip:focus-visible{outline:2px solid var(--fg);outline-offset:2px}
.dia-g{background:var(--pos)!important;color:var(--on-status)!important}
.dia-p{background:var(--neg)!important;color:var(--on-status)!important}
.dia-z{background:var(--card2);color:var(--fg)}
:is(.dq-sq,.dia-it,.dm-it) .thumb{box-shadow:none!important;border:0!important;border-radius:0!important;clip-path:none!important;animation:none!important;outline:0!important;background:none!important;object-fit:contain;filter:drop-shadow(0 4px 6px rgba(0,0,0,.25))}
:is(.dd-fts,.dt-l,.dq-sq,.dia-it,.dm-it) span.thumb{background:var(--card2)!important;border-radius:10px!important}
.dia-quem{position:absolute;top:9px;left:11px;font-size:11px;font-weight:700;color:var(--sub)}
.dia-seta{position:absolute;z-index:2;left:50%;top:52px;display:grid;place-items:center;width:30px;height:30px;box-sizing:border-box;margin-left:-15px;border-radius:50%;background:var(--bg);border:2.5px solid currentColor;color:var(--pos);pointer-events:none}
.dia-seta.p,.dq-seta.p{color:var(--neg)}
.dia-seta svg{width:15px;height:15px}
.dia-seta svg,.dq-seta svg,.dia-ic svg,.dm-mais svg{fill:none;stroke:currentColor;stroke-width:3.2;stroke-linecap:round;stroke-linejoin:round}
.dia-pend{display:flex;flex-direction:column;gap:12px}
.dia-pend:empty{display:none}
.dia-ok{padding:12px 14px;border-radius:14px;background:var(--pos);color:var(--on-status);font-size:14px;font-weight:800}
/* Pergunta (as duas formas): moldura com contorno azul. */
.dia-q{display:flex;flex-direction:column;gap:6px;padding:7px;border-radius:22px;background:var(--card);border:1.5px solid var(--rap);-webkit-backdrop-filter:var(--vidro);backdrop-filter:var(--vidro)}
.dia-lado{padding:8px 10px;border-radius:14px;background:var(--card2)}
.dia-lado.rec{background:linear-gradient(rgba(255,255,255,.04),rgba(255,255,255,.04)),var(--card2)}
.dia-rot{display:flex;justify-content:space-between;gap:10px;padding-bottom:4px;font-size:12px;font-weight:800;color:var(--sub)}
.dia-it{display:flex;align-items:center;gap:8px;min-height:44px}
.dia-it .thumb{flex:none;width:36px;height:36px}
.dia-it .nome{flex:1;min-width:0;font-size:14px;font-weight:700;overflow-wrap:anywhere}
.dia-it .v{font-size:14px;font-weight:800;white-space:nowrap;font-variant-numeric:tabular-nums}
.dia-rbx{display:grid;grid-template-columns:auto minmax(0,1fr);gap:6px}
.dia-rbx label{grid-column:1/-1;padding:4px 6px 0;font-size:13px;font-weight:800}
.dia-rbx label small{font-size:12px;font-weight:600;color:var(--sub)}
.dia-rbx-lin{display:contents}
.dia-rbx .seg{flex:none;margin:0}
.dia-rbx .seg button{flex:none;min-height:44px;padding:0 12px;font-size:13px;font-weight:800}
.dia-rbx input{box-sizing:border-box;width:100%;min-width:0;min-height:50px;margin:0;padding:0 12px;border:1px solid var(--borda);border-radius:12px;background:var(--card2);color:var(--fg);font:inherit;font-size:17px;font-weight:800;-webkit-appearance:none}
.dia-rbx input:focus{outline:0;border-color:var(--rap)}
.dia-bts{display:grid;grid-template-columns:1fr 1fr;gap:6px}
.dia-q .dia-bts .btn{min-height:50px;margin:0;padding:0 8px;border:0;border-radius:14px;background:var(--fg);color:var(--bg);box-shadow:none;font-size:15px;font-weight:800;text-transform:none;letter-spacing:0}
.dia-q .dia-bts .btn.sec{background:var(--card2);color:var(--fg)}
.dia-q .dia-bts .btn:active{opacity:.8}
/* Pergunta curta (topo do Perfil): abre no toque. */
.dq-lin{display:grid;grid-template-columns:minmax(0,1fr) auto 18px;align-items:center;gap:8px;min-height:64px;padding:4px 4px 4px 8px}
.dq-txt{display:flex;flex-direction:column;gap:6px;min-width:0}
.dq-txt>b{font-size:15px;font-weight:800;line-height:1.2}
.dq-txt>b small{margin-left:6px;font-size:11.5px;font-weight:700;color:var(--sub)}
.dq-fs{display:flex;flex-wrap:wrap;align-items:center;gap:4px}
.dq-sq{display:grid;place-items:center;flex:none;width:40px;height:40px;border-radius:10px;background:var(--card2)}
.dq-sq.r{background:linear-gradient(rgba(255,255,255,.04),rgba(255,255,255,.04)),var(--card2)}
.dq-sq .thumb{width:32px;height:32px}
.dq-seta{display:grid;place-items:center;flex:none;width:22px;height:22px;box-sizing:border-box;border-radius:50%;border:2px solid currentColor;color:var(--pos)}
.dq-seta svg{width:11px;height:11px}
.dq-dif{display:flex;flex-direction:column;align-items:flex-end;padding:8px 10px;border-radius:12px;text-align:right}
.dq-dif b{font-size:20px}
.dq-dif small{font-size:10px;font-weight:800;white-space:nowrap}
.dq-chev{color:var(--sub);font-size:22px;font-weight:800;line-height:1;transition:transform .15s}
.dia-q.aberta .dq-chev{transform:rotate(90deg)}
.dq-det{display:flex;flex-direction:column;gap:6px}
/* Pergunta grande (tela do Diário): Dou | Recebo em mosaico. */
.dd-cab{display:flex;justify-content:space-between;align-items:baseline;gap:8px;padding:6px 8px 4px}
.dd-cab b{font-size:16px;font-weight:800}
.dd-cab small{font-size:12px;font-weight:700;color:var(--sub);white-space:nowrap}
.dd-duo{position:relative;display:grid;grid-template-columns:1fr 1fr;gap:6px}
.dd-l{position:relative;display:flex;flex-direction:column;align-items:center;min-width:0;padding:28px 8px 10px;border-radius:14px;background:var(--card2);text-align:center}
.dd-l.r{background:linear-gradient(rgba(255,255,255,.04),rgba(255,255,255,.04)),var(--card2)}
.dd-fts{display:flex;flex-wrap:wrap;justify-content:center;gap:2px;margin-bottom:6px}
.dd-fts .thumb{width:96px;height:96px}
.dd-l.n2 .dd-fts .thumb{width:64px;height:64px}
.dd-l.n3 .dd-fts{display:grid;grid-template-columns:repeat(2,52px)}
.dd-l.n3 .dd-fts .thumb{width:52px;height:52px}
.dd-l.n5 .dd-fts .thumb{width:40px;height:40px}
.dd-l>b{font-size:22px}
.dd-n{margin-top:4px;font-size:11.5px;font-weight:700;line-height:1.3;color:var(--sub);overflow-wrap:anywhere}
.dd-dif{display:flex;justify-content:space-between;align-items:center;gap:10px;padding:10px 14px;border-radius:14px}
.dd-dif span{font-size:12px;font-weight:800}
.dd-dif b{font-size:28px}
/* Tela do Diário */
#dia-secao{gap:12px}
#tela-dia .ti-corpo,#tela-dman .ti-corpo{padding-top:12px}
#tela-dia .ti-titulo b,#tela-dman .ti-titulo b{font-family:var(--f-titulo);font-style:var(--t-estilo);font-weight:var(--t-peso);font-size:var(--fs-5)}
/* Placar: bloco cheio + 3 períodos. */
.dp-mos{display:grid;grid-template-columns:repeat(3,1fr);gap:6px}
.dp-luc{grid-column:1/-1;display:flex;justify-content:space-between;align-items:flex-end;gap:10px;padding:14px 16px;border-radius:18px}
.dp-t{min-width:0}
.dp-t small{display:block;font-size:12px;font-weight:800;opacity:.8}
.dp-t b{display:block;font-size:42px}
.dp-pct{text-align:right;font-size:12px;font-weight:800;line-height:1.25}
.dp-pct strong{display:block;font-size:20px;font-weight:800;white-space:nowrap}
.dp-chip{min-height:46px;margin:0;padding:0 8px;border-radius:14px;border:1px solid var(--borda);background:var(--card);color:var(--fg);box-shadow:none;font:inherit;font-size:15px;font-weight:800;-webkit-tap-highlight-color:transparent}
.dp-chip.on{background:var(--fg);border-color:var(--fg);color:var(--bg)}
.dp-chip:active{opacity:.7}
/* Lucro acumulado + Melhor / Pior / Média / Com lucro. */
.dia-bento{display:grid;grid-template-columns:1fr 1fr;gap:6px}
.dia-gf{grid-column:1/-1;display:flex;flex-direction:column;gap:4px;padding:12px 12px 6px;border-radius:18px;background:var(--card);border:1px solid var(--borda)}
.dia-gf small{font-size:12px;font-weight:800;color:var(--sub)}
.dia-gf svg{display:block;width:100%;height:auto;overflow:visible}
.dia-st{display:flex;align-items:center;gap:10px;min-width:0;min-height:62px;padding:0 12px;border-radius:14px;background:var(--card);border:1px solid var(--borda)}
.dia-st>div{min-width:0}
.dia-st small{display:block;font-size:11px;font-weight:700;color:var(--sub)}
.dia-st b{display:block;font-size:19px}
.dia-ic{display:grid;place-items:center;flex:none;width:28px;height:28px;border-radius:50%;color:var(--on-status);background:var(--sub)}
.dia-ic svg{width:62%;height:62%}
.dia-ic.g{background:var(--pos)}.dia-ic.p{background:var(--neg)}.dia-ic.b{background:var(--rap)}.dia-ic.l{background:var(--hold)}
/* Cada trade: Dou | Recebo em cima, data e resultado embaixo. */
.dia-trs{display:flex;flex-direction:column;gap:12px}
.dt-tr{display:flex;flex-direction:column;gap:6px;padding:7px;border-radius:22px;background:var(--card);border:1px solid var(--borda);-webkit-backdrop-filter:var(--vidro);backdrop-filter:var(--vidro)}
.dt-mos{position:relative;display:grid;grid-template-columns:1fr 1fr;grid-template-rows:auto 58px;gap:6px}
.dt-l{position:relative;display:flex;flex-direction:column;align-items:center;min-width:0;padding:26px 8px 10px;border-radius:14px;background:var(--card2);text-align:center}
.dt-l.r{background:linear-gradient(rgba(255,255,255,.04),rgba(255,255,255,.04)),var(--card2)}
.dt-l .m{display:flex;flex-wrap:wrap;justify-content:center;gap:2px;margin-bottom:4px}
.dt-l .m .thumb{width:64px;height:64px}
.dt-l.n2 .m .thumb{width:50px;height:50px}
.dt-l.n3 .m .thumb{width:40px;height:40px}
.dt-l.n5 .m .thumb{width:32px;height:32px}
.dt-l>b{font-size:17px}
.dt-mos .dia-seta{top:40px}
.dt-d{display:flex;flex-direction:column;justify-content:center;gap:2px;min-width:0;padding:0 12px;border-radius:14px;background:var(--card2)}
.dt-d b{font-size:16px;font-weight:800;white-space:nowrap}
.dt-d small{font-size:11.5px;font-weight:700;color:var(--sub);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.dt-tag{display:inline-block;margin-left:4px;padding:1px 6px;border-radius:6px;background:var(--hold);color:var(--on-hold,var(--on-status));font-size:10px;font-style:normal;font-weight:800;vertical-align:2px}
.dt-g{display:flex;align-items:center;justify-content:space-between;gap:6px;min-width:0;padding:0 14px;border-radius:14px}
.dt-g span{font-size:11px;font-weight:800}
.dt-g b{font-size:24px}
.dt-g b.dia-gr,.dia-st b.dia-gr{font-size:16px}
.dp-t b.dia-gr{font-size:32px}
.dia-apagar{width:100%;min-height:46px;margin:0;border:1.5px solid var(--neg);border-radius:14px;background:none;box-shadow:none;color:var(--neg);font:inherit;font-size:14px;font-weight:800}
.dia-vazio{display:flex;flex-direction:column;gap:6px;padding:16px;border-radius:18px;border:1.5px dashed var(--borda)}
.dia-vazio.erro{border:1.5px solid var(--neg);background:var(--card)}
.dia-vazio b{font-size:16px;font-weight:800}
.dia-vazio span{font-size:13px;font-weight:600;color:var(--sub);line-height:1.45}
/* Trade antiga à mão. */
.dm-mais{flex:none;display:flex;align-items:center;justify-content:center;width:44px;height:44px;padding:0;border-radius:50%;border:0;background:var(--fg);color:var(--bg);-webkit-tap-highlight-color:transparent}
.dm-mais:active,.dm-val:active{opacity:.7}
.dm-pe{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;max-width:640px;margin:0 auto}
.dm-pe .ti-voltar{margin:0}
.dm-pe .dm-salvar{min-height:50px;border:0;border-radius:14px;background:var(--fg);color:var(--bg);box-shadow:none;font-size:15px;font-weight:800;text-transform:none;letter-spacing:0}
#dm-corpo{gap:12px}
.dm-lin{display:flex;align-items:center;justify-content:space-between;gap:12px;min-height:58px;padding:0 8px 0 14px;border-radius:18px;background:var(--card);border:1px solid var(--borda)}
.dm-lin label{font-size:15px;font-weight:800}
.dm-lin input[type=date]{min-height:44px;padding:0 12px;border:1px solid var(--borda);border-radius:12px;background:var(--card2);color:var(--fg);font:inherit;font-size:16px;font-weight:800;-webkit-appearance:none}
.dm-lado{display:flex;flex-direction:column;gap:6px;padding:7px;border-radius:22px;background:var(--card);border:1px solid var(--borda)}
.dm-rot{display:flex;justify-content:space-between;align-items:baseline;padding:6px 8px 2px}
.dm-rot b{font-size:16px;font-weight:800}
.dm-rot .dia-num{font-size:20px}
.dm-it{display:flex;align-items:center;gap:8px;min-height:64px;padding:0 4px 0 6px;border-radius:14px;background:var(--card2)}
.dm-it .thumb{flex:none;width:52px;height:52px}
.dm-it .nome{flex:1;min-width:0;font-size:14px;font-weight:800;overflow-wrap:anywhere}
.dm-val{flex:none;min-width:84px;min-height:44px;padding:0 10px;border:0;border-radius:10px;background:var(--card);color:var(--fg);box-shadow:none;font:inherit;font-size:15px;font-weight:800;text-align:right;-webkit-tap-highlight-color:transparent}
.dm-val.falta{color:var(--neg)}
.dm-it input{flex:none;width:104px;min-height:44px;box-sizing:border-box;padding:0 10px;border:1.5px solid var(--rap);border-radius:10px;background:var(--bg);color:var(--fg);font:inherit;font-size:16px;font-weight:800;text-align:right;-webkit-appearance:none}
.dm-x{flex:none;width:44px;height:44px;padding:0;border:0;background:none;box-shadow:none;color:var(--sub);font-size:22px;line-height:1}
.dm-rbx{display:flex;align-items:center;justify-content:space-between;gap:12px;min-height:58px;padding:0 6px 0 12px;border-radius:14px;background:var(--card2)}
.dm-rbx label{font-size:14px;font-weight:800}
.dm-rbx input{width:120px;min-height:44px;box-sizing:border-box;padding:0 10px;border:1px solid var(--borda);border-radius:12px;background:var(--card);color:var(--fg);font:inherit;font-size:16px;font-weight:800;text-align:right;-webkit-appearance:none}
.dm-rbx input:focus{outline:0;border-color:var(--rap)}
.dm-add{width:100%;min-height:50px;margin:0;border:1.5px dashed var(--borda);border-radius:14px;background:none;box-shadow:none;color:var(--fg);font:inherit;font-size:14px;font-weight:800}
.dm-add:disabled{opacity:.4}
.dm-tot{display:flex;justify-content:space-between;align-items:center;padding:10px 14px;border-radius:14px}
.dm-tot span{font-size:12px;font-weight:800}
.dm-tot b{font-size:28px}
.dm-erro{margin:0;padding:10px 14px;border-radius:14px;background:var(--card2);color:var(--neg);font-size:13.5px;font-weight:700}
.dm-erro:empty{display:none}
#fb-fundo.sobre-ti{z-index:48}
#fb-folha.sobre-ti{z-index:49}
`;
}

// <script> do diário: desenha as perguntas e a tela, e fala com o Scriptable
// pela ponte (PONTE + 'diario?acao=sim|nao|apagar&id=..&r=..').
// A página atualiza na hora; a resposta da ponte (window.receberDiario) confirma.
// window.thAbrirDiario() abre a tela; window.thDiarioPendentes() diz quantas perguntas há.
function script(dadosJson, ponteJson, miniJson) {
  return `<script>
(function(){
  var PONTE = ${ponteJson};
  var D = ${dadosJson};
  var MINI = ${miniJson};
  var aberta = null, apagarArmado = null, okTimer = null;
  var rbx = {}, perguntaAberta = {};
  function $(id){ return document.getElementById(id); }
  if (!$('dia-secao') || !$('dia-pend')) return;
  function esc(s){
    return String(s == null ? '' : s).replace(/[&<>"']/g, function(c){ return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; });
  }
  function fmt(n){ return String(Math.round(Math.abs(n))).replace(/\\B(?=(\\d{3})+(?!\\d))/g, '.'); }
  function sinal(n){ n = Math.round(n); return (n > 0 ? '+' : n < 0 ? '−' : '') + fmt(n); }
  function cor(n){ n = Math.round(n); return n > 0 ? 'pos' : n < 0 ? 'neg' : 'sub'; }
  // v8.29 (Mosaico): bloco cheio do resultado (verde, rosa ou neutro).
  function fundo(n){ n = Math.round(n); return n > 0 ? 'dia-g' : n < 0 ? 'dia-p' : 'dia-z'; }
  // De 100 mil para cima (com o sinal), o número diminui para caber no bloco.
  function gr(n){ return Math.abs(Math.round(n)) >= 100000 ? ' dia-gr' : ''; }
  // Tamanho das fotos pelo número de itens do lado.
  function nc(l){ return l.length <= 1 ? 'n1' : l.length === 2 ? 'n2' : l.length <= 4 ? 'n3' : 'n5'; }
  function icone(d){ return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + d + '"/></svg>'; }
  var SETA = icone('M4 12h15M13 5.5l6.5 6.5-6.5 6.5');
  function seta(n, classe){ return '<span class="' + classe + (Math.round(n) < 0 ? ' p' : '') + '" aria-hidden="true">' + SETA + '</span>'; }
  function soma(l){ var s = 0; for (var k = 0; k < l.length; k++) s += l[k].v || 0; return s; }
  // v8.27.1: mesma conta do placar (value de hoje). v8.28.0: o Robux entra como
  // foi digitado ("o que caiu ou saiu da conta", já sem a taxa): sem ×0,7 de novo.
  function lucro(t){ return somaHoje(t.entrou) - somaHoje(t.saiu) + (t.robux || 0); }
  function dois(n){ return (n < 10 ? '0' : '') + n; }
  var MESES = ['jan','fev','mar','abr','mai','jun','jul','ago','set','out','nov','dez'];
  function quando(ms){
    var x = new Date(ms), h = new Date();
    var hora = dois(x.getHours()) + ':' + dois(x.getMinutes());
    if (x.toDateString() === h.toDateString()) return 'hoje ' + hora;
    return dois(x.getDate()) + '/' + dois(x.getMonth() + 1) + ' ' + hora;
  }
  function thumb(it){
    var u = MINI[String(it.a)];
    return u ? '<img class="thumb" src="' + esc(u) + '" alt="">' : '<span class="thumb"></span>';
  }
  // Miniaturas de um lado (todas; a linha quebra se precisar).
  function mini(l){ return l.map(thumb).join(''); }
  function ponte(q){
    try {
      var f = document.createElement('iframe');
      f.style.display = 'none';
      f.src = PONTE + 'diario?' + q + '&t=' + Date.now();
      document.body.appendChild(f);
      setTimeout(function(){ if (f.parentNode) f.parentNode.removeChild(f); }, 5000);
    } catch (e) {}
  }
  function robuxDe(id){
    var r = rbx[id] || { modo: 'rec', txt: '' };
    var n = parseInt(String(r.txt).replace(/\\D/g, ''), 10) || 0;
    return r.modo === 'rec' ? n : -n;
  }

  function lado(l, classe, rotulo){
    return '<div class="dia-lado ' + classe + '"><div class="dia-rot"><span>' + rotulo + '</span><span>' + fmt(somaHoje(l)) + '</span></div>' +
      l.map(function(it){
        return '<div class="dia-it">' + thumb(it) + '<span class="nome">' + esc(it.n) + '</span><span class="v">' + fmt(vHoje(it)) + '</span></div>';
      }).join('') + '</div>';
  }

  // ---------- Perguntas (topo do Inventário) ----------
  function cartao(p){
    var r = rbx[p.id] || (rbx[p.id] = { modo: 'rec', txt: '' });
    var dif = soma(p.entrou) - soma(p.saiu) + robuxDe(p.id);
    var ab = !!perguntaAberta[p.id];
    var sq = function(l, r){ return l.map(function(it){ return '<span class="dq-sq' + r + '">' + thumb(it) + '</span>'; }).join(''); };
    var h = '<div class="dia-q dq' + (ab ? ' aberta' : '') + '" data-id="' + p.id + '">' +
      '<button type="button" class="dq-lin dia-b0" data-abrir-p="1" aria-expanded="' + ab + '">' +
      '<span class="dq-txt"><b>Você fez esta trade?<small>' + esc(quando(p.data)) + (p.partes > 1 ? ' · ' + p.partes + ' consultas' : p.origem === 'widget' ? ' · pelo widget' : '') + '</small></b>' +
      '<span class="dq-fs" aria-label="Dou ' + p.saiu.length + ', recebo ' + p.entrou.length + '">' + sq(p.saiu, '') + seta(dif, 'dq-seta') + sq(p.entrou, ' r') + '</span></span>' +
      '<span class="dq-dif ' + fundo(dif) + '"><b class="dia-num">' + sinal(dif) + '</b><small>value de hoje</small></span>' +
      '<span class="dq-chev" aria-hidden="true">›</span></button>';
    if (ab) {
      h += '<div class="dq-det">' + lado(p.saiu, 'dou', 'Dou') + lado(p.entrou, 'rec', 'Recebo') + robuxCampo('dia-r-', p, r) + '</div>';
    }
    return h + botoesPergunta() + '</div>';
  }
  // v7.9 (DI-2): a pergunta é a mesma no Perfil e no Diário: "Dei / Recebi" em
  // tudo (itens e Robux) e os botões na mesma ordem ("Sim, fiz" à esquerda,
  // como no Perfil), para o dedo acostumado não errar.
  function robuxCampo(pref, p, r){
    return '<div class="dia-rbx"><label for="' + pref + p.id + '">Robux <small>(opcional: o que caiu ou saiu da conta)</small></label>' +
      '<div class="dia-rbx-lin"><div class="seg peq"><button type="button" data-modo="dei" class="' + (r.modo === 'dei' ? 'on' : '') + '">Dou</button>' +
      '<button type="button" data-modo="rec" class="' + (r.modo === 'rec' ? 'on' : '') + '">Recebo</button></div>' +
      '<input id="' + pref + p.id + '" type="text" inputmode="numeric" pattern="[0-9]*" autocomplete="off" placeholder="0" value="' + esc(r.txt) + '"></div></div>';
  }
  function botoesPergunta(){
    return '<div class="dia-bts"><button type="button" class="btn" data-acao="sim">Sim, fiz</button><button type="button" class="btn sec" data-acao="nao">Não foi trade</button></div>';
  }
  function desenharPerguntas(){
    $('dia-pend').innerHTML = D.pendentes.map(cartao).join('');
  }
  // v7.0: a mesma pergunta na tela do Diário, como duelo Dei | Recebi.
  function nomes(l){ return l.map(function(it){ return esc(it.n); }).join(', '); }
  function duelo(p){
    var r = rbx[p.id] || (rbx[p.id] = { modo: 'rec', txt: '' });
    var dif = soma(p.entrou) - soma(p.saiu) + robuxDe(p.id);
    var ladoD = function(l, r, rot){
      return '<div class="dd-l' + r + ' ' + nc(l) + '"><small class="dia-quem">' + rot + '</small><div class="dd-fts">' + mini(l) + '</div>' +
        '<b class="dia-num">' + fmt(soma(l)) + '</b><span class="dd-n">' + nomes(l) + '</span></div>';
    };
    return '<div class="dia-q dd" data-id="' + p.id + '">' +
      '<div class="dd-cab"><b>Você fez esta trade?</b><small>' + esc(quando(p.data)) + (p.partes > 1 ? ' · ' + p.partes + ' consultas' : p.origem === 'widget' ? ' · pelo widget' : '') + '</small></div>' +
      '<div class="dd-duo">' + ladoD(p.saiu, '', 'Dou') + ladoD(p.entrou, ' r', 'Recebo') + seta(dif, 'dia-seta') + '</div>' +
      '<div class="dd-dif ' + fundo(dif) + '"><span>Pelo value de hoje</span><b class="dia-num">' + sinal(dif) + '</b></div>' +
      robuxCampo('dt-r-', p, r) + botoesPergunta() + '</div>';
  }

  // ---------- Tela do Diário ----------
  // Lucro acumulado da trade mais antiga até hoje (área + linha + pontos), no
  // estilo do gráfico da tela do item. Cores por style (var() em atributo de SVG
  // não é garantido no WebKit).
  function grafico(serie){
    var W = 320, H = 110, E = 2, BAIXO = H + 18;
    var t0 = serie[0][0], t1 = serie[serie.length - 1][0];
    var lo = 0, hi = 0;
    serie.forEach(function(p){ if (p[1] < lo) lo = p[1]; if (p[1] > hi) hi = p[1]; });
    if (hi === lo) hi = lo + 1;
    function x(t){ return E + ((t - t0) / (t1 - t0 || 1)) * (W - 2 * E); }
    function y(v){ return 8 + (1 - (v - lo) / (hi - lo)) * (H - 16); }
    function cs(v){ return v < 0 ? 'var(--neg)' : 'var(--pos)'; }
    var y0 = y(0).toFixed(1);
    var linha = '';
    serie.forEach(function(p, k){ linha += (k ? 'L' : 'M') + x(p[0]).toFixed(1) + ' ' + y(p[1]).toFixed(1); });
    var area = linha + 'L' + x(t1).toFixed(1) + ' ' + y(0).toFixed(1) + 'L' + x(t0).toFixed(1) + ' ' + y(0).toFixed(1) + 'Z';
    var ult = serie[serie.length - 1];
    var txt = 'font-size="10" style="fill:var(--sub)"';
    function dc(t){ var d = new Date(t); return dois(d.getDate()) + '/' + dois(d.getMonth() + 1); }
    return '<svg viewBox="0 0 ' + W + ' ' + BAIXO + '" role="img" aria-label="Gráfico do lucro acumulado">' +
      '<defs><clipPath id="dia-cp"><rect x="0" y="0" width="' + W + '" height="' + y0 + '"/></clipPath>' +
      '<clipPath id="dia-cn"><rect x="0" y="' + y0 + '" width="' + W + '" height="' + (BAIXO - y(0)).toFixed(1) + '"/></clipPath></defs>' +
      '<line x1="0" x2="' + W + '" y1="' + y(0).toFixed(1) + '" y2="' + y(0).toFixed(1) + '" style="stroke:var(--sub);opacity:.45" stroke-dasharray="3 3"/>' +
      '<path d="' + area + '" clip-path="url(#dia-cp)" style="fill:var(--pos);opacity:.14"/>' +
      '<path d="' + area + '" clip-path="url(#dia-cn)" style="fill:var(--neg);opacity:.14"/>' +
      '<path d="' + linha + '" clip-path="url(#dia-cp)" style="fill:none;stroke:var(--pos)" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>' +
      '<path d="' + linha + '" clip-path="url(#dia-cn)" style="fill:none;stroke:var(--neg)" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>' +
      (serie.length <= 16 ? serie.slice(1, -1).map(function(p){ return '<circle cx="' + x(p[0]).toFixed(1) + '" cy="' + y(p[1]).toFixed(1) + '" r="2.5" style="fill:' + cs(p[1]) + '"/>'; }).join('') : '') +
      '<circle cx="' + x(ult[0]).toFixed(1) + '" cy="' + y(ult[1]).toFixed(1) + '" r="4" style="fill:' + cs(ult[1]) + ';stroke:var(--card)" stroke-width="2"/>' +
      '<text x="' + (x(ult[0]) - 6).toFixed(1) + '" y="' + (y(ult[1]) - 8).toFixed(1) + '" text-anchor="end" font-size="11" font-weight="700" style="fill:' + cs(ult[1]) + '">' + sinal(ult[1]) + '</text>' +
      '<text x="' + E + '" y="' + (y(0) - 3).toFixed(1) + '" font-size="10" style="fill:var(--sub)">0</text>' +
      '<text x="' + E + '" y="' + (BAIXO - 1) + '" ' + txt + '>' + dc(t0) + '</text>' +
      '<text x="' + (W - E) + '" y="' + (BAIXO - 1) + '" text-anchor="end" ' + txt + '>' + dc(t1) + '</text></svg>';
  }
  // ---------- Placar de lucro (v8.10, protótipo P3) ----------
  // Recebo − Dou pelo value de HOJE de cada item (h; sem preço hoje, o value
  // guardado v), inclusive nas trades à mão. Robux como foi digitado (o que caiu
  // ou saiu da conta, já sem taxa). % = lucro ÷ total do Dou no período.
  var PERIODOS = { '7d': 7, '30d': 30, 'tudo': 0 };
  var periodo = '30d';
  try { var pg = localStorage.getItem('th-dia-placar'); if (PERIODOS[pg] != null) periodo = pg; } catch (e) {}
  function vHoje(it){ return typeof it.h === 'number' ? it.h : (it.v || 0); }
  function somaHoje(l){ var s = 0; for (var k = 0; k < l.length; k++) s += vHoje(l[k]); return s; }
  function placar(){
    var dias = PERIODOS[periodo];
    var desde = dias ? Date.now() - dias * 86400000 : -Infinity;
    var luc = 0, dou = 0, n = 0;
    D.trades.forEach(function(t){
      if (!(t.data >= desde)) return;
      luc += lucro(t);
      dou += somaHoje(t.saiu);
      n++;
    });
    // DD-16: as trades que passaram do limite de 500 só existem como soma.
    if (!dias && D.arquivo && D.arquivo.n) { luc += D.arquivo.lucro || 0; dou += D.arquivo.dou || 0; n += D.arquivo.n; }
    var pct = n && dou > 0 ? Math.abs(luc / dou * 100).toFixed(1).replace('.', ',') + '%' : '';
    var sobe = !n || Math.round(luc) === 0 ? '' : luc > 0 ? '▲ ' : '▼ ';
    var chips = ['7d', '30d', 'tudo'].map(function(p){
      return '<button type="button" class="dp-chip' + (p === periodo ? ' on' : '') + '" data-periodo="' + p + '" aria-pressed="' + (p === periodo) + '">' + (p === 'tudo' ? 'Tudo' : p) + '</button>';
    }).join('');
    // v8.29 (Mosaico): bloco cheio com o lucro do período; o % ao lado; os 3 períodos embaixo.
    var rotulo = !n ? (dias ? 'Nenhuma trade nos últimos ' + dias + ' dias' : 'Nenhuma trade ainda') : dias ? 'Lucro em ' + dias + ' dias' : 'Lucro de todas as trades';
    return '<div class="dp-mos" role="group" aria-label="Período do lucro"><div class="dp-luc ' + (n ? fundo(luc) : 'dia-z') + '">' +
      '<div class="dp-t"><small>' + rotulo + '</small><b class="dia-num' + gr(luc) + '">' + (n ? sinal(luc) : '—') + '</b></div>' +
      (pct ? '<div class="dp-pct"><strong>' + sobe + pct + '</strong>sobre o que deu</div>' : '') + '</div>' + chips + '</div>';
  }
  function desenharSecao(){
    if (D.ilegivel) {
      $('dia-secao').innerHTML = '<div class="dia-vazio erro"><b>O Diário não abriu</b><span>O arquivo das trades está ilegível, e a cópia também. Nada foi apagado, e o app não grava nada por cima enquanto estiver assim.</span>' +
        '<span>Feche e abra o app. Se continuar, toque em Mais > Diagnóstico > Copiar diagnóstico.</span></div>';
      return;
    }
    var l = D.trades;
    var n = l.length;
    // O gráfico, os 4 números e a lista seguem o período do placar.
    var diasP = PERIODOS[periodo];
    var desdeP = diasP ? Date.now() - diasP * 86400000 : -Infinity;
    var lp = l.filter(function(t){ return t.data >= desdeP; });
    var np2 = lp.length;
    var total = 0, melhor = -Infinity, pior = Infinity, ganhou = 0;
    lp.forEach(function(t){ var x = lucro(t); total += x; if (x > melhor) melhor = x; if (x < pior) pior = x; if (Math.round(x) > 0) ganhou++; });
    // v8.10 (protótipo P3): o placar do período fica no topo, no lugar do antigo "Lucro até hoje".
    var np = D.pendentes.length;
    var h = (!n && !np) ? '' : placar();
    // v7.0: as perguntas são respondidas aqui mesmo, como duelos.
    if (np) h += D.pendentes.map(duelo).join('');
    if (np2) {
      // D.trades vem da mais nova para a mais antiga. Em "Tudo", começa da soma das
      // trades guardadas só como total (DD-16), igual ao placar.
      var arq = !diasP && D.arquivo && D.arquivo.n ? D.arquivo : null;
      var acc = arq ? arq.lucro || 0 : 0;
      var media = (total + acc) / (np2 + (arq ? arq.n : 0));
      var antigas = lp.slice().reverse(), serie = [[antigas[0].data - 86400000, acc]];
      antigas.forEach(function(t){ acc += lucro(t); serie.push([t.data, acc]); });
      // v8.29 (Mosaico): gráfico em cima e os 4 números em blocos 2 × 2.
      var st = function(ic, d, rot, val, classe){
        return '<div class="dia-st"><span class="dia-ic ' + ic + '">' + icone(d) + '</span><div><small>' + rot + '</small><b class="dia-num ' + classe + '">' + val + '</b></div></div>';
      };
      h += '<div class="dia-bento"><div class="dia-gf"><small>Lucro acumulado</small>' + grafico(serie) + '</div>' +
        st('g', 'M12 20V6M5.5 12 12 5.5l6.5 6.5', 'Melhor', sinal(melhor), cor(melhor) + gr(melhor)) +
        st('p', 'M12 4v14M5.5 12l6.5 6.5 6.5-6.5', 'Pior', sinal(pior), cor(pior) + gr(pior)) +
        st('b', 'M4 16l5-5 4 4 7-8', 'Média', sinal(media), cor(media) + gr(media)) +
        st('l', 'M5 12.5l4.5 4.5L19 7.5', 'Com lucro', ganhou + ' de ' + np2, '') + '</div>';
    }
    if (n && !np2) {
      h += '<div class="dia-vazio"><b>Nenhuma trade nestes ' + diasP + ' dias</b><span>Toque em Tudo para ver ' + (n === 1 ? 'a trade guardada.' : 'as ' + n + ' trades guardadas.') + '</span></div>';
    }
    if (np2) {
      // v8.29 (Mosaico): cada trade = Dou | Recebo (fotos e soma) em cima; data e
      // Robux à esquerda e o resultado num bloco cheio à direita, embaixo.
      // O toque mostra os itens e "Apagar do diário" (o 2º toque apaga).
      h += '<div class="dia-trs">' + lp.map(function(t){
        var lu = lucro(t);
        var x = new Date(t.data);
        var rb = t.robux ? (t.robux > 0 ? 'Recebo ' : 'Dou ') + fmt(Math.abs(t.robux)) + ' Robux' : 'sem Robux';
        return '<div class="dt-tr"><button type="button" class="dt-ab dia-b0" data-abrir="' + t.id + '" aria-expanded="' + (aberta === t.id) + '">' +
          '<span class="dt-mos"><span class="dt-l ' + nc(t.saiu) + '"><small class="dia-quem">Dou</small><span class="m">' + mini(t.saiu) + '</span><b class="dia-num">' + fmt(somaHoje(t.saiu)) + '</b></span>' +
          '<span class="dt-l r ' + nc(t.entrou) + '"><small class="dia-quem">Recebo</small><span class="m">' + mini(t.entrou) + '</span><b class="dia-num">' + fmt(somaHoje(t.entrou)) + '</b></span>' +
          seta(lu, 'dia-seta') +
          '<span class="dt-d"><b>' + x.getDate() + ' ' + MESES[x.getMonth()] + (t.manual ? '<i class="dt-tag">à mão</i>' : '') + '</b><small>' + rb + '</small></span>' +
          '<span class="dt-g ' + fundo(lu) + '"><span>' + (Math.round(lu) < 0 ? 'perda' : 'lucro') + '</span><b class="dia-num' + gr(lu) + '">' + sinal(lu) + '</b></span></span></button>' +
          (aberta === t.id ? (t.saiu.length ? lado(t.saiu, 'dou', 'Dou') : '') + (t.entrou.length ? lado(t.entrou, 'rec', 'Recebo') : '') : '') +
          // Trade à mão recém-salva (id < 0) só pode ser apagada depois que a ponte devolve o id.
          (aberta === t.id && t.id > 0 ? '<button type="button" class="dia-apagar" data-apagar="' + t.id + '">' + (apagarArmado ? 'Toque de novo para apagar' : 'Apagar do diário') + '</button>' : '') +
          '</div>';
      }).join('') + '</div>';
    }
    if (n || np) {
      h += '<p class="nota">Lucro = value de hoje do que entrou − do que saiu + Robux que caiu ou saiu da conta. Toque numa trade para ver os itens. Mais detalhes na Ajuda.</p>';
    } else {
      h += '<div class="dia-vazio"><b>Nenhuma trade ainda</b><span>' + (D.comecou
        ? 'O app compara os seus itens a cada consulta (painel e widget). Quando itens saírem e outros entrarem, ele pergunta no topo do Perfil se foi uma trade. Para registrar uma trade antiga, toque no + lá em cima.'
        : 'A partir desta abertura o app passa a acompanhar os seus itens. Quando itens saírem e outros entrarem, ele pergunta no topo do Perfil se foi uma trade.') + '</span></div>';
    }
    $('dia-secao').innerHTML = h;
  }
  function tudo(){
    // v8.10: o "+" da trade antiga só aparece depois que o Diário começou nesta conta.
    var mais = $('td-mais');
    if (mais) mais.classList.toggle('oculto', !D.comecou);
    desenharPerguntas();
    desenharSecao();
    if (window.thAoMudarDiario) { try { window.thAoMudarDiario(D.pendentes.length, D.ilegivel); } catch (e) {} }
  }
  // O último estado confirmado pelo arquivo: se a ponte recusar, a tela volta para ele.
  var certo = { trades: D.trades.slice(), pendentes: D.pendentes.slice() };
  // Aviso por cima de qualquer tela (o do topo do Perfil não aparece com o Diário aberto).
  var toastTimer = null;
  function avisoErro(txt){
    var t = $('dia-toast');
    if (!t) {
      t = document.createElement('div');
      t.id = 'dia-toast';
      t.className = 'an-toast';
      t.setAttribute('role', 'alert');
      document.body.appendChild(t);
    }
    t.textContent = txt;
    t.classList.add('on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function(){ t.classList.remove('on'); }, 4000);
  }

  function avisoOk(txt){
    var el = $('dia-ok');
    el.textContent = txt;
    el.classList.remove('oculto');
    clearTimeout(okTimer);
    okTimer = setTimeout(function(){ el.classList.add('oculto'); }, 4000);
  }

  function abrirTela(){
    aberta = null;
    desenharSecao();
    var t = $('tela-dia');
    t.classList.remove('oculto');
    t.scrollTop = 0;
    document.documentElement.classList.add('ti-aberta');
  }
  function fecharTela(){
    $('tela-dia').classList.add('oculto');
    var item = $('tela-item');
    if (!item || item.classList.contains('oculto')) document.documentElement.classList.remove('ti-aberta');
  }
  window.thAbrirDiario = abrirTela;
  window.thDiarioPendentes = function(){ return D.pendentes.length; };
  $('td-voltar').addEventListener('click', fecharTela);

  // v7.0: as perguntas são respondidas no topo do Inventário (curtas) e na tela
  // do Diário (duelo). As duas usam as mesmas regras.
  function tocarPergunta(ev){
    var card = ev.target.closest('.dia-q');
    if (!card) return false;
    var id = Number(card.getAttribute('data-id'));
    var b = ev.target.closest('button');
    if (!b) return true;
    if (b.getAttribute('data-abrir-p')) {
      perguntaAberta[id] = !perguntaAberta[id];
      desenharPerguntas();
      return true;
    }
    var modo = b.getAttribute('data-modo');
    if (modo) {
      rbx[id] = rbx[id] || { modo: 'rec', txt: '' };
      rbx[id].modo = modo;
      desenharPerguntas();
      desenharSecao();
      return true;
    }
    var acao = b.getAttribute('data-acao');
    if (!acao) return true;
    var p = null, k;
    for (k = 0; k < D.pendentes.length; k++) if (D.pendentes[k].id === id) { p = D.pendentes[k]; break; }
    if (!p) return true;
    D.pendentes.splice(k, 1);
    if (acao === 'sim') {
      var r = robuxDe(id);
      D.trades.unshift({ id: p.id, data: p.data, saiu: p.saiu, entrou: p.entrou, robux: r });
      ponte('acao=sim&id=' + id + '&r=' + r);
      avisoOk('Trade salva no Diário (Mais > Diário de trades).');
    } else {
      ponte('acao=nao&id=' + id);
    }
    delete rbx[id];
    delete perguntaAberta[id];
    tudo();
    return true;
  }
  $('dia-pend').addEventListener('click', tocarPergunta);
  function digitarRobux(ev){
    var card = ev.target.closest('.dia-q');
    if (!card || ev.target.tagName !== 'INPUT') return;
    var id = Number(card.getAttribute('data-id'));
    var limpo = ev.target.value.replace(/\\D/g, '').slice(0, 9);
    if (limpo !== ev.target.value) ev.target.value = limpo;
    rbx[id] = rbx[id] || { modo: 'rec', txt: '' };
    rbx[id].txt = limpo;
    var p = null;
    for (var k = 0; k < D.pendentes.length; k++) if (D.pendentes[k].id === id) p = D.pendentes[k];
    if (!p) return;
    var dif = soma(p.entrou) - soma(p.saiu) + robuxDe(id);
    // v8.29 (Mosaico): o bloco do resultado muda de cor junto (e a seta).
    var bl = card.querySelector('.dq-dif, .dd-dif');
    if (!bl) return;
    bl.className = bl.className.split(' ')[0] + ' ' + fundo(dif);
    var el = bl.querySelector('b');
    if (el) el.textContent = sinal(dif);
    var sa = card.querySelector('.dq-seta, .dia-seta');
    if (sa) sa.classList.toggle('p', Math.round(dif) < 0);
  }
  $('dia-pend').addEventListener('input', digitarRobux);
  $('dia-secao').addEventListener('input', digitarRobux);
  $('dia-secao').addEventListener('click', function(ev){
    if (ev.target.closest('.dia-q') && tocarPergunta(ev)) return;
    var b = ev.target.closest('button');
    if (!b) return;
    var per = b.getAttribute('data-periodo');
    if (per && PERIODOS[per] != null) {
      periodo = per;
      try { localStorage.setItem('th-dia-placar', per); } catch (e) {}
      desenharSecao();
      return;
    }
    var ap = b.getAttribute('data-apagar');
    if (ap) {
      // Apagar pede um segundo toque (sem confirm(), que pode não existir no Scriptable).
      if (!apagarArmado) {
        apagarArmado = setTimeout(function(){ apagarArmado = null; desenharSecao(); }, 3000);
        desenharSecao();
        return;
      }
      clearTimeout(apagarArmado);
      apagarArmado = null;
      var id = Number(ap);
      D.trades = D.trades.filter(function(t){ return t.id !== id; });
      aberta = null;
      ponte('acao=apagar&id=' + id);
      tudo();
      return;
    }
    var ab = b.getAttribute('data-abrir');
    if (ab) {
      ab = Number(ab);
      aberta = aberta === ab ? null : ab;
      clearTimeout(apagarArmado);
      apagarArmado = null;
      desenharSecao();
    }
  });

  // ---------- Trade antiga à mão (v8.10, protótipo T2) ----------
  // Busca no catálogo = a mesma folha do Avaliar (window.thBuscarItem).
  // Cada item entra com o value de hoje (sem value, o RAP); tocar no número
  // abre um campo para pôr o value da época. Robux: como no Diário, o que caiu
  // (Recebo) ou saiu (Dou) da conta, do jeito que a pessoa digitar.
  var MAX_LADO = ${MAX_ITENS_EVENTO};
  var man = null;
  function hojeTxt(){ var h = new Date(); return h.getFullYear() + '-' + dois(h.getMonth() + 1) + '-' + dois(h.getDate()); }
  function manVazia(){ return { data: hojeTxt(), saiu: [], entrou: [], rDou: '', rRec: '', editando: null, erro: '' }; }
  function soNum(s){ return String(s == null ? '' : s).replace(/\\D/g, '').slice(0, 11); }
  // Robux com até 8 dígitos (o arquivo zera acima de 100 milhões).
  function manRobux(){ return (parseInt(man.rRec, 10) || 0) - (parseInt(man.rDou, 10) || 0); }
  function manLado(lado, rotulo, chaveR, idR){
    var l = man[lado];
    var h = '<div class="dm-lado"><div class="dm-rot"><b>' + rotulo + '</b><span class="dia-num">' + fmt(soma(l)) + '</span></div>';
    l.forEach(function(it, k){
      var ed = man.editando && man.editando.lado === lado && man.editando.k === k;
      h += '<div class="dm-it">' + thumb(it) + '<span class="nome">' + esc(it.n) + '</span>' +
        (ed
          ? '<input id="dm-ed" type="text" inputmode="numeric" pattern="[0-9]*" autocomplete="off" aria-label="Value de ' + esc(it.n) + '" value="' + (it.v || '') + '">'
          : '<button type="button" class="dm-val' + (it.v > 0 ? '' : ' falta') + '" data-ed="' + lado + ':' + k + '" aria-label="Mudar o value de ' + esc(it.n) + '">' + (it.v > 0 ? fmt(it.v) : 'value?') + '</button>') +
        '<button type="button" class="dm-x" data-tira="' + lado + ':' + k + '" aria-label="Tirar ' + esc(it.n) + '">×</button></div>';
    });
    h += '<div class="dm-rbx"><label for="' + idR + '">Robux</label><input id="' + idR + '" type="text" inputmode="numeric" pattern="[0-9]*" autocomplete="off" placeholder="0" value="' + esc(man[chaveR]) + '"></div>';
    h += '<button type="button" class="dm-add" data-add="' + lado + '"' + (l.length >= MAX_LADO ? ' disabled' : '') + '>+ Adicionar</button></div>';
    return h;
  }
  function manLucro(){ return soma(man.entrou) - soma(man.saiu) + manRobux(); }
  function desenharMan(){
    var lu = manLucro();
    var ativo = document.activeElement && document.activeElement.id;
    $('dm-corpo').innerHTML =
      '<div class="dm-lin"><label for="dm-data">Data</label><input id="dm-data" type="date" min="2006-01-01" max="' + hojeTxt() + '" value="' + esc(man.data) + '"></div>' +
      manLado('saiu', 'Dou', 'rDou', 'dm-rdou') + manLado('entrou', 'Recebo', 'rRec', 'dm-rrec') +
      '<div class="dm-tot ' + fundo(lu) + '"><span>Lucro</span><b id="dm-lucro" class="dia-num">' + sinal(lu) + '</b></div>' +
      '<p class="dm-erro" id="dm-erro" role="alert">' + esc(man.erro) + '</p>';
    var ed = $('dm-ed');
    if (ed) { ed.focus(); try { ed.select(); } catch (e) {} }
    else if (ativo === 'dm-rdou' || ativo === 'dm-rrec') $(ativo).focus();
  }
  function atualizarTotaisMan(){
    var lu = manLucro(), el = $('dm-lucro');
    if (el) { el.textContent = sinal(lu); el.parentNode.className = 'dm-tot ' + fundo(lu); }
  }
  function abrirMan(){
    man = manVazia();
    desenharMan();
    var t = $('tela-dman');
    t.classList.remove('oculto');
    t.scrollTop = 0;
  }
  function fecharMan(){
    $('tela-dman').classList.add('oculto');
    man = null;
  }
  // Fecha o campo do value: vazio, zero ou letras voltam ao número de antes.
  // Só guarda o número (sem redesenhar): usado no pointerdown de um botão,
  // para a tela não mudar por baixo do dedo antes do clique.
  function confirmarEdicao(){
    if (!man || !man.editando) return false;
    var e = man.editando;
    man.editando = null;
    var n = parseInt(e.txt, 10) || 0;
    var it = man[e.lado][e.k];
    if (it && n > 0) it.v = n;
    return true;
  }
  function fecharEdicao(){
    if (confirmarEdicao()) desenharMan();
  }
  var ultimaMan = null;
  function salvarMan(){
    if (!man) return;
    fecharEdicao();
    man.erro = '';
    var falta = man.saiu.concat(man.entrou).filter(function(it){ return !(it.v > 0); })[0];
    if (!man.saiu.length && !man.entrou.length) man.erro = 'Adicione pelo menos 1 item.';
    else if (falta) man.erro = 'Falta o value de ' + falta.n + '.';
    else if (!/^\\d{4}-\\d{2}-\\d{2}$/.test(man.data)) man.erro = 'Escolha a data.';
    else if (man.data > hojeTxt()) man.erro = 'A data não pode ser no futuro.';
    else if (man.data < '2006-01-02') man.erro = 'Escolha uma data a partir de 2006.';
    if (man.erro) { desenharMan(); return; }
    var p = man.data.split('-');
    var data = new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]), 12, 0, 0).getTime();
    var r = manRobux();
    var lista = function(l){ return l.map(function(it){ return it.a + ':' + it.v; }).join(','); };
    var copia = function(it){ return { a: it.a, n: it.n, v: it.v, h: it.h }; };
    var t = { id: -Date.now(), data: data, manual: true, saiu: man.saiu.map(copia), entrou: man.entrou.map(copia), robux: r };
    // A página mostra na hora (em ordem de data); a resposta da ponte traz o id de verdade.
    D.trades.push(t);
    D.trades.sort(function(x, y){ return y.data - x.data; });
    // Guarda o que foi digitado: se a ponte recusar, a tela reabre com tudo.
    ultimaMan = man;
    ponte('acao=manual&d=' + data + '&r=' + r + '&s=' + lista(man.saiu) + '&e=' + lista(man.entrou));
    fecharMan();
    aberta = null;
    // Trade de antes do período aberto: mostra "Tudo", senão ela sumiria ao salvar.
    if (PERIODOS[periodo] && data < Date.now() - PERIODOS[periodo] * 86400000) periodo = 'tudo';
    tudo();
  }
  $('td-mais').addEventListener('click', abrirMan);
  $('dm-voltar').addEventListener('click', fecharMan);
  $('dm-salvar').addEventListener('click', salvarMan);
  $('dm-corpo').addEventListener('click', function(ev){
    if (!man) return;
    var b = ev.target.closest('button');
    if (!b) return;
    var add = b.getAttribute('data-add');
    if (add) {
      fecharEdicao();
      if (man[add].length >= MAX_LADO) return;
      if (!window.thBuscarItem) { man.erro = 'A busca de itens não carregou. Abra o app de novo.'; desenharMan(); return; }
      window.thBuscarItem('Adicionar em ' + (add === 'saiu' ? 'Dou' : 'Recebo'), function(i){
        if (!man || man[add].length >= MAX_LADO) return;
        var v = i.value != null && i.value > 0 ? i.value : (i.rap > 0 ? i.rap : 0);
        if (i.thumb && !MINI[String(i.id)]) MINI[String(i.id)] = i.thumb;
        // h = value de hoje (o mesmo do catálogo que paraPagina usa), para o placar; v pode virar o da época.
        man[add].push({ a: Number(i.id), n: i.nome, v: v, h: v > 0 ? v : null });
        man.erro = '';
        desenharMan();
      });
      return;
    }
    var ed = b.getAttribute('data-ed');
    if (ed) {
      fecharEdicao();
      var pe = ed.split(':');
      var alvo = man[pe[0]][Number(pe[1])];
      man.editando = { lado: pe[0], k: Number(pe[1]), txt: alvo && alvo.v > 0 ? String(alvo.v) : '' };
      desenharMan();
      return;
    }
    var tira = b.getAttribute('data-tira');
    if (tira) {
      fecharEdicao();
      var pt = tira.split(':');
      man[pt[0]].splice(Number(pt[1]), 1);
      desenharMan();
    }
  });
  $('dm-corpo').addEventListener('input', function(ev){
    if (!man) return;
    var el = ev.target;
    if (el.id === 'dm-data') { man.data = el.value; return; }
    var limpo = soNum(el.value);
    if (limpo !== el.value) el.value = limpo;
    if (el.id === 'dm-ed') { if (man.editando) man.editando.txt = limpo; return; }
    if (limpo.length > 8) { limpo = limpo.slice(0, 8); el.value = limpo; }
    if (el.id === 'dm-rdou') man.rDou = limpo;
    else if (el.id === 'dm-rrec') man.rRec = limpo;
    else return;
    atualizarTotaisMan();
  });
  // Toque num botão (da tela ou do rodapé) com o campo do value aberto: guarda o
  // número já no pointerdown, sem redesenhar; o clique do botão redesenha.
  function pointerBotao(ev){
    if (ev.target.closest('button')) confirmarEdicao();
  }
  $('dm-corpo').addEventListener('pointerdown', pointerBotao);
  $('tela-dman').querySelector('.ti-pe').addEventListener('pointerdown', pointerBotao);
  $('dm-corpo').addEventListener('change', function(ev){
    if (man && ev.target.id === 'dm-data') man.data = ev.target.value;
  });
  // O campo do value fecha ao sair dele ou no "Ir" do teclado.
  $('dm-corpo').addEventListener('focusout', function(ev){
    // Espera um pouco: se o toque foi num botão da tela, o clique dele fecha o campo antes.
    if (ev.target.id === 'dm-ed') setTimeout(function(){ if (man && man.editando && document.activeElement !== $('dm-ed')) fecharEdicao(); }, 300);
  });
  $('dm-corpo').addEventListener('keydown', function(ev){
    if (ev.target.id === 'dm-ed' && ev.key === 'Enter') { ev.preventDefault(); fecharEdicao(); }
  });

  // Resposta da ponte: o estado gravado no arquivo (confirma o que a página fez).
  window.receberDiario = function(res){
    if (!res || res.erro) {
      var msg = res && res.erro ? res.erro : 'resposta vazia';
      var diag = $('diag-diario');
      if (diag) diag.textContent = 'Diário: ' + msg;
      // Não gravou: a tela volta ao que está no arquivo (a pergunta ou a trade reaparece).
      D.trades = certo.trades.slice();
      D.pendentes = certo.pendentes.slice();
      aberta = null;
      $('dia-ok').classList.add('oculto');
      tudo();
      // v8.10: trade à mão recusada: a tela reabre com o que foi digitado.
      if (ultimaMan) {
        man = ultimaMan;
        ultimaMan = null;
        man.editando = null;
        man.erro = 'Não salvou: ' + msg + '.';
        desenharMan();
        $('tela-dman').classList.remove('oculto');
      } else avisoErro('Não gravou no Diário. Tente de novo.');
      return;
    }
    ultimaMan = null;
    certo = { trades: (res.trades || D.trades).slice(), pendentes: (res.pendentes || []).slice() };
    D.ilegivel = !!res.ilegivel;
    // Não traz de volta perguntas que a pessoa já respondeu nesta tela.
    D.trades = res.trades || D.trades;
    var ids = {};
    for (var k = 0; k < D.pendentes.length; k++) ids[D.pendentes[k].id] = 1;
    D.pendentes = (res.pendentes || []).filter(function(p){ return ids[p.id]; });
    D.comecou = res.comecou;
    if ('arquivo' in res) D.arquivo = res.arquivo;
    tudo();
  };

  tudo();
})();
</script>`;
}

module.exports = {
  detectar, responder, adicionarManual, apagar, paraPagina, idsDaPagina,
  topo, tela, css, script,
};
