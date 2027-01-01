// Diário de trades (v6.1): detecção automática + "lucro até hoje". Também a tela Início, que
// mostra a pergunta do Diário entre os cartões grandes (v9).
// Painel e widget comparam os itens da conta principal (uaids do Rolimon's)
// com a consulta anterior. Se algo saiu E algo entrou, nasce uma pergunta
// pendente ("Você fez esta trade?"); quem pergunta é o painel, no Início.
// Só saiu ou só entrou (compra, venda, presente) não pergunta.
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
    // { userId: { ref, sumidos, soltos, pendentes } } das outras contas usadas aqui.
    contas: obj(d.contas),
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
  if (Object.keys(d.contas).length) salvar.contas = d.contas;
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
    // v9: trocou de conta (Ajustes): o que era da outra fica guardado, e o desta volta.
    if (d.userId && d.ref) d.contas[d.userId] = { ref: d.ref, sumidos: d.sumidos, soltos: d.soltos, pendentes: d.pendentes };
    const volta = d.userId !== userId && d.contas[userId];
    if (volta) {
      delete d.contas[userId];
      Object.assign(d, volta, { userId });
      return aplicar(d, userId, atual, porUaid, rolimons, agora, origem);
    }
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
    // v8.10: com trades anotadas à mão, mantém a ordem por data.
    d.trades.sort((x, y) => x.data - y.data);
    cortarTrades(d);
  }
  gravar(store, d);
  return true;
}

// v8.10: trade anotada à mão ("Anotar trade").
// m = { data, robux, saiu: [{ a, v }], entrou: [{ a, v }] }, já lido da ponte.
// O nome vem do catálogo; v é o value do dia. u é sintético ('m' + id + '-' + n): nunca é um
// uaid real, e a detecção automática não olha as trades. Retorna o id novo (ou lança erro).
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

// "Desfazer" (v9): o painel guarda o que copiar() devolveu antes de cada mudança e, no
// Desfazer, só as perguntas e as trades voltam (o inventário de referência fica o de agora).
function copiar(store) {
  const d = ler(store);
  return { userId: d.userId, pendentes: d.pendentes, trades: d.trades, arquivo: d.arquivo };
}
function voltar(store, c) {
  const d = ler(store);
  if (!c || c.userId !== d.userId) throw new Error('nada para desfazer');
  d.pendentes = c.pendentes;
  d.trades = c.trades;
  d.arquivo = c.arquivo;
  gravar(store, d);
}

// Dados para a página: só da conta principal, com o value de HOJE de cada item
// (o value da hora fica no arquivo, sem aparecer). Item fora do catálogo fica
// com o value guardado.
// v9: pegou = { uaid: value do dia da trade } dos itens de agora que vieram de uma trade
// guardada (a ficha do item mostra "Desde que você pegou"). As trades anotadas à
// mão ficam de fora: não têm o uaid do item.
function paraPagina(store, rolimons, userId, itens) {
  const d = ler(store);
  const pegou = {};
  const meus = {};
  for (const i of itens || []) meus[String(i.uaid)] = 1;
  for (const t of d.trades) {
    if (t.userId !== userId || t.manual) continue;
    for (const x of t.entrou) if (meus[x.u] && Number(x.v) > 0) pegou[x.u] = Number(x.v);
  }
  const hoje = (it) => {
    const c = doCatalogo(rolimons, it.a);
    const v = c && c.v != null ? c.v : it.v;
    return { a: it.a, n: (c && c.n) || it.n, v: typeof v === 'number' ? v : 0 };
  };
  const pronta = (t) => ({ id: t.id, data: t.data, saiu: t.saiu.map(hoje), entrou: t.entrou.map(hoje), robux: t.robux || 0 });
  const mesmaConta = d.userId === userId;
  return {
    pegou,
    // Arquivo e cópia ilegíveis: a tela avisa (não pode parecer um Diário vazio).
    ilegivel: d.estado === 'corrompido',
    // DD-16: soma das trades cortadas pelo limite (entra só no "Tudo").
    arquivo: mesmaConta && d.arquivo.n ? d.arquivo : null,
    pendentes: mesmaConta ? d.pendentes.map(pronta) : [],
    trades: d.trades.filter((t) => t.userId === userId).map(pronta).reverse(),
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
// Desenho guia-trade/prototipos/app-completo.html (verDiario, jTrade, jAnota e agora).
function secaoInicio() {
  return '<div id="aba-inicio" class="aba"></div>';
}
function secao() {
  return '<div id="aba-diario" class="aba oculto"><div class="an-sol pl-sol oculto" id="dia-per">' +
    [['7', '7 dias'], ['30', '30 dias'], ['0', 'Tudo']].map((p) =>
      '<button type="button" data-per="' + p[0] + '" aria-pressed="' + (p[0] === '30') + '">' + p[1] + '</button>').join('') +
    '</div><div id="dia-corpo"></div></div>';
}

function css() {
  return `
/* ===== Diário ===== */
.dia-l{display:grid;gap:8px;margin-top:8px}
.in-total>strong b{font-weight:800}
button.dia-c{display:block;width:100%;text-align:left}
.dia-c header{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px}
.dia-c header strong{display:flex;align-items:center;gap:5px;font-size:19px}
.dia-d{display:grid;grid-template-columns:1fr 18px 1fr;align-items:start;gap:8px;color:#8f96a0}
.dia-d>.an-i{width:18px;height:18px;margin-top:29px}
.dia-d small{display:block;margin-bottom:4px;font-size:13px;line-height:18px;font-weight:600;color:var(--sub)}
.dia-d .f{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:4px}
.dia-d .an-q{border-radius:9px}
.dia-d .an-q .thumb{width:70%;height:70%}
.dia-d .an-mr{color:var(--fg)}
/* ===== Início: uma coisa por vez, em cartão grande ===== */
:root{--pe:calc(max(12px,env(safe-area-inset-bottom)) + 76px)}
#aba-inicio{display:block}
body[data-aba=inicio]:has(.ini-big){padding-bottom:var(--pe)}
.ini-p{display:flex;align-items:center;gap:6px;height:20px;margin-bottom:8px}
.ini-p i{flex:1;height:5px;border-radius:3px;background:#2b2f35;overflow:hidden}
.ini-p s{display:block;height:100%;border-radius:3px;background:var(--botao)}
.ini-trilho{margin:0 -16px;padding:0 16px;overflow:hidden;overflow:clip}
.ini-fita{position:relative}
.ini-big{display:flex;flex-direction:column;min-height:calc(100vh - var(--f,84px) - var(--pe) - max(16px,env(safe-area-inset-top)));padding:12px;touch-action:pan-y;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}
.ini-big.viz{position:absolute;top:0;width:100%}
.ini-big.dir{left:calc(100% + 16px)}
.ini-big.esq{left:calc(-100% - 16px)}
.ini-big>header{display:flex;align-items:center;gap:12px}
.ini-big>header h2{flex:1;margin:0;font-size:24px;line-height:28px;font-weight:800;letter-spacing:-.3px}
.ini-big>header small{display:block;font-size:15px;line-height:19px;font-weight:500;letter-spacing:0;color:var(--sub)}
.ini-ic{flex:none;display:grid;place-items:center;width:46px;height:46px;border-radius:50%;background:var(--fundo-roxo);color:var(--claro)}
.ini-ic.mal{background:#3d1518;color:var(--neg)}
.ini-ic .an-i{width:24px;height:24px}
.ini-corpo{flex:1;display:flex;flex-direction:column;justify-content:center;padding:6px 0}
.ini-dois{display:grid;grid-template-columns:auto 1fr;gap:10px}
.ini-dois .sec{padding:0 24px}
.ini-big .btn:not(.sec){position:relative;overflow:hidden}
.ini-brilho{position:absolute;top:0;bottom:0;left:0;width:30%;background:linear-gradient(100deg,transparent,#ffffff40,transparent);pointer-events:none}
.ini-fig{display:grid;justify-items:center;text-align:center}
.ini-fig .an-q{width:168px;border-radius:28px}
.ini-fig .an-cai{top:10px;right:10px;width:38px;height:38px}
.ini-fig .an-cai .an-i{width:24px;height:24px}
.ini-fig strong{margin-top:14px;font-size:25px;line-height:30px;font-weight:800}
.ini-bars{margin-top:22px}
.ini-bars p{display:grid;grid-template-columns:52px 1fr auto;align-items:center;gap:10px;height:40px;margin:0}
.ini-bars p>i{height:16px;border-radius:8px;background:#23262b;overflow:hidden}
.ini-bars i i{display:block;height:100%;border-radius:8px}
.ini-bars span{color:var(--sub)}
.ini-bars b{min-width:64px;font-size:20px;text-align:right}
.ini-fila small{display:block;margin-bottom:8px;font-size:17px;font-weight:700;color:var(--sub);text-align:center}
.ini-fila>div{display:flex;justify-content:center;gap:10px}
.ini-fila>div>span{flex:0 1 116px;min-width:0}
.ini-fila .an-q{border-radius:20px}
.ini-fila .v{display:flex;align-items:center;justify-content:center;gap:4px;margin-top:4px;font-size:18px;font-weight:700;color:var(--rap)}
.ini-fila .v .an-i{width:16px;height:16px}
.ini-res{display:flex;align-items:center;justify-content:center;gap:8px;margin-top:14px;font-size:36px;line-height:42px;font-weight:800;letter-spacing:-.5px}
.ini-res b{font-weight:800}
.ini-res .an-i{width:30px;height:30px}
/* Nada rola no Início: o cartão aperta aos poucos até caber (função cabe). */
.ap1 .an-pq.solto{margin-top:6px;padding-top:2px}
.ap1 .an-pq.solto li{min-height:32px;padding:2px 0}
.ap1 .ini-corpo{padding:2px 0}
.ap1 .an-gente,.ap1 .an-ld{margin-bottom:4px}
.ap1 .ini-bars{margin-top:14px}
.ap1 .an-pe{margin-top:4px}
.ap2 .an-q4>*{aspect-ratio:1/.84}
.ap2 .an-q4 .thumb{width:54%;height:auto;aspect-ratio:1}
.ap2 .ini-fig .an-q{width:136px}
.ap2 .ini-fila>div>span{flex-basis:92px}
.ap3 .an-q4>*{aspect-ratio:1/.68}
.ap3 .an-q4 .thumb{width:44%}
.ap3 .an-vs{margin:4px 0}
.ap3 .ini-fig .an-q{width:104px}
.ap3 .ini-fig .an-cai{width:30px;height:30px}
.ap3 .ini-fig strong{margin-top:8px}
.ap3 .ini-fila>div>span{flex-basis:72px}
.ap3 .ini-fila small{margin-bottom:4px}
.ap3 .ini-res{margin-top:6px;font-size:30px;line-height:34px}
.ap3 .ini-bars p{height:32px}
.ap4 .an-pq.solto{display:none}
.ap4 .ini-fig .an-q{width:76px;border-radius:20px}
.ap4 .ini-fila>div>span{flex-basis:56px}
.ap4 .ini-corpo{padding:0}
.ap4 .ini-fila small{margin-bottom:2px;font-size:15px;line-height:18px}
.ap4 .ini-fila .v{margin-top:0;font-size:16px;line-height:20px}
.ap4 .an-vs{margin:0}
.ap4 .ini-res{margin-top:2px;font-size:26px;line-height:30px}
/* "Teve Robux?": o número grande. */
.ini-num{display:flex;align-items:center;justify-content:center;gap:10px;height:76px}
.ini-num .an-i{width:32px;height:32px;color:var(--rap)}
.ini-num input{flex:none;width:calc(var(--n)*29px + 6px);min-width:0;padding:0;border:0;outline:0;background:none;color:#fff;font:inherit;font-size:44px;font-weight:800;letter-spacing:-1px;-webkit-appearance:none}
.ini-num input::placeholder{color:var(--sub);opacity:1}
#jan .ini-num+.an-sol{margin:4px 0 0}
`;
}

// Roda na página. D = paraPagina() ou null; MINI = { assetId: url }.
function paginaDiario(A, D, MINI, PONTE) {
  var T = window.thTrade;
  var ic = A.ic;
  D = D || { trades: [], pendentes: [] };
  var per = 30;
  var trades = [];
  var X = null; // a trade sendo anotada: { r: [{ id }], d: [{ u, id }], rr, rd }
  function $(id) { return document.getElementById(id); }

  // Uma trade guardada com os values de hoje. g = o que ele ganhou.
  function item(x) {
    var i = T.item(x.a, x.n);
    if (!TH_D.catalogo[x.a]) i.rap = i.vb = x.v || 0;
    return i;
  }
  function pronta(t) {
    var r = T.montar({ dou: t.saiu.map(item), rec: t.entrou.map(item), rd: Math.max(0, -(t.robux || 0)), rr: Math.max(0, t.robux || 0), liq: true });
    r.id = t.id;
    r.data = t.data;
    r.g = r.tr.value - r.td.value;
    // No Diário a cor é a do ganho.
    r.v = { nivel: r.g < 0 ? 1 : 3 };
    return r;
  }
  function ganho(g) { return ic('x') + '<b>' + A.sinal(g) + fmtNum(Math.abs(g)) + '</b>'; }
  function cor(g) { return g < 0 ? 'neg' : 'pos'; }

  // ---------- Ponte: uma mudança por vez; volta(true) quando o iPhone gravou ----------
  var fila = [];
  function pedir(q, volta) {
    var p = { volta: volta, t: setTimeout(function () { receber({ erro: 'sem resposta' }); }, 20000) };
    fila.push(p);
    var f = document.createElement('iframe');
    f.style.display = 'none';
    f.src = PONTE + 'diario?' + q + '&t=' + Date.now();
    document.body.appendChild(f);
    setTimeout(function () { if (f.parentNode) f.parentNode.removeChild(f); }, 5000);
  }
  function receber(res) {
    var p = fila.shift();
    if (p) clearTimeout(p.t);
    if (!res || res.erro) {
      window.thMsg('Não deu para guardar agora', null, true);
      return;
    }
    D = res;
    desenhar();
    if (window.thInicioMudou) window.thInicioMudou();
    if (p && p.volta) p.volta();
  }
  window.receberDiario = receber;
  function desfazer() { pedir('acao=desfazer'); }
  // A pergunta do Início ("Você fez esta trade?").
  window.thDiario = {
    pergunta: function () { return D.pendentes.length ? pronta(D.pendentes[D.pendentes.length - 1]) : null; },
    responder: function (id, sim, robux) {
      pedir('acao=' + (sim ? 'sim' : 'nao') + '&id=' + id + '&r=' + (robux || 0), function () {
        if (sim) window.thFesta();
        window.thMsg(sim ? 'Anotada no Diário' : 'Não vai para o Diário', desfazer);
      });
    },
  };

  // ---------- A tela ----------
  function lado(nome, itens, robux) {
    return '<div><small>' + nome + '</small><span class="f">' + itens.map(function (i) { return '<span class="an-q">' + A.miniatura(i.id) + '</span>'; }).join('') + '</span>' +
      (robux ? '<span class="an-mr">+ ' + ic('x') + fmtNum(robux) + ' Robux</span>' : '') + '</div>';
  }
  function desenhar() {
    var tem = D.trades.length > 0;
    $('dia-mais').classList.toggle('oculto', !tem);
    $('dia-per').classList.toggle('oculto', !tem);
    if ($('aba-diario').classList.contains('oculto')) return;
    var h;
    if (D.ilegivel) h = '<div class="pr">' + ic('aviso') + '<span><b>O Diário não abriu</b><small>Nada foi apagado. Feche e abra o app.</small></span></div>';
    else if (!tem) {
      h = '<div class="meio"><span class="ic">' + ic('livro') + '</span><b>Nenhuma trade anotada</b><small>As que você fizer aparecem aqui.</small>' +
        '<button type="button" class="btn" data-anota="1">Anotar trade</button></div>';
    } else {
      // Os dias inteiros: "7 dias" pega desde o começo do dia.
      var de = 0;
      if (per) {
        de = new Date();
        de.setHours(0, 0, 0, 0);
        de = de.getTime() - per * 86400000;
      }
      trades = D.trades.filter(function (t) { return t.data >= de; }).map(pronta);
      var arq = !per && D.arquivo;
      var g = trades.reduce(function (s, r) { return s + r.g; }, 0) + (arq ? arq.lucro : 0);
      var n = trades.length + (arq ? arq.n : 0);
      h = '<div class="in-total"><small>Ganho em value</small><strong style="color:var(--' + cor(g) + ')">' + ganho(g) + '</strong><p><span><i>' + n + (n === 1 ? ' trade' : ' trades') + '</i></span></p></div>' +
        '<div class="dia-l">' + trades.map(function (r, k) {
          return '<button type="button" class="an-c dia-c" data-t="' + k + '"><header><b>' + T.dia(r.data) + '</b><strong class="' + cor(r.g) + '">' + ganho(r.g) + '</strong></header>' +
            '<div class="dia-d">' + lado('Recebeu', r.rec, r.robux) + ic('troca') + lado('Deu', r.dou, r.robuxDou) + '</div></button>';
        }).join('') + '</div>';
    }
    if ($('dia-corpo').thH === h) return;
    $('dia-corpo').thH = h;
    $('dia-corpo').innerHTML = h;
    var ids = [];
    trades.forEach(function (r) { r.rec.concat(r.dou).forEach(function (i) { ids.push(i.id); }); });
    A.pedirMiniaturas(ids);
  }
  function entrar() {
    var c = $('dia-corpo');
    A.rola(c.querySelector('.in-total strong b'));
    var cs = c.querySelectorAll('.in-total,.dia-c,.meio');
    for (var n = 0; n < Math.min(cs.length, 8); n++) A.anima(cs[n], [{ opacity: 0, transform: 'scale(.95)' }, { opacity: 1, transform: 'none' }], n * 35);
  }
  window.thAbrirDiario = function () { desenhar(); entrar(); };

  function verTrade(r) {
    window.thJan.abrir({
      html: function () {
        return window.thJan.topo(T.dia(r.data)) + T.lados(r, 'Recebeu', 'Deu') + '<div class="an-pe">' + A.vereditoHtml(r) +
          '<button type="button" class="btn apaga" data-apaga="1">' + ic('lixo') + 'Apagar</button></div>';
      },
      tocar: function (b) {
        if (!b.hasAttribute('data-apaga')) { T.tocar(b, r); return; }
        window.thJan.fechar();
        pedir('acao=apagar&id=' + r.id, function () { window.thMsg('Trade apagada', desfazer); });
      },
    });
  }

  // ---------- Anotar trade ----------
  function total(l, robux) {
    var v = T.itens(l).reduce(function (s, i) { return s + i.vb; }, 0) + robux;
    return v ? ic('x') + A.curto(v) : '';
  }
  function campo(id, nome, v) {
    return '<label class="num">' + ic('x') + '<input id="' + id + '" inputmode="numeric" placeholder="' + nome + '" aria-label="' + nome + '" value="' + (v ? fmtNum(v) : '') + '" autocomplete="off"></label>';
  }
  function largar() {
    var era = X;
    if (era.r.length || era.d.length || era.rr || era.rd) window.thMsg('Saiu sem guardar', function () { X = era; anotar(); });
  }
  function lista(l) {
    return T.itens(l).filter(function (i) { return i.vb > 0; }).map(function (i) { return i.id + ':' + i.vb; }).join(',');
  }
  function anotar() {
    window.thJan.abrir({
      html: function () {
        return window.thJan.topo('Anotar trade') + '<h3>Recebi<span id="dia-tr">' + total(X.r, X.rr) + '</span></h3><div class="an-q4">' + T.vagas(T.itens(X.r), 'r') + '</div>' +
          campo('dia-rr', 'Robux que caiu na conta', X.rr) + '<h3>Dei<span id="dia-td">' + total(X.d, X.rd) + '</span></h3><div class="an-q4">' + T.vagas(T.itens(X.d), 'd') + '</div>' +
          campo('dia-rd', 'Robux que dei', X.rd) + '<div class="an-fim um"><button type="button" class="btn" data-guarda="1"' + (X.r.length && X.d.length ? '' : ' disabled') + '>Guardar</button></div>';
      },
      digitar: function (el) {
        var k = el.id === 'dia-rr' ? 'rr' : 'rd';
        X[k] = window.thRobux(el);
        $(k === 'rr' ? 'dia-tr' : 'dia-td').innerHTML = k === 'rr' ? total(X.r, X.rr) : total(X.d, X.rd);
      },
      tocar: function (b) {
        var x = b.getAttribute('data-tira');
        var k = b.getAttribute('data-pega');
        if (x) {
          X[x.split(',')[0]].splice(Number(x.split(',')[1]), 1);
          window.thJan.redesenhar();
        } else if (k) {
          T.escolher({
            titulo: k === 'r' ? 'Recebi estes itens' : 'Dei estes itens', meu: k === 'd', sel: X[k],
            mudou: function (l) { X[k] = l; },
            pronto: anotar,
            sair: largar,
          });
        } else if (b.hasAttribute('data-guarda')) {
          window.thVira(b, function () {
            var q = 'acao=manual&d=' + Date.now() + '&r=' + (X.rr - X.rd) + '&s=' + lista(X.d) + '&e=' + lista(X.r);
            window.thJan.fechar();
            pedir(q, function () {
              window.thFesta();
              window.thMsg('Anotada no Diário', desfazer);
            });
          });
        }
      },
      sair: largar,
    });
  }
  function nova() {
    X = { r: [], d: [], rr: 0, rd: 0 };
    anotar();
  }

  $('dia-mais').addEventListener('click', nova);
  $('aba-diario').addEventListener('click', function (ev) {
    var b = ev.target.closest('button');
    if (!b) return;
    if (b.hasAttribute('data-anota')) nova();
    else if (b.hasAttribute('data-t')) verTrade(trades[Number(b.getAttribute('data-t'))]);
    else if (b.hasAttribute('data-per')) {
      per = Number(b.getAttribute('data-per'));
      var bs = document.querySelectorAll('[data-per]');
      for (var n = 0; n < bs.length; n++) bs[n].setAttribute('aria-pressed', bs[n] === b);
      desenhar();
      entrar();
    }
  });
  window.receberMiniaturas(MINI || {});
  desenhar();
  if (!$('aba-diario').classList.contains('oculto')) entrar();
}

// Início: os cartões grandes, um por vez. Passam sozinhos em 5 s; arrastar pula.
// ESPERA = a página abriu com os dados guardados e os de agora estão a caminho (painel.js).
// TELA = o que o Início da página anterior mostrava (fica na tela até a conta nova acabar).
function paginaInicio(A, ESPERA, TELA) {
  var T = window.thTrade;
  var ic = A.ic;
  var LENTO = 'cubic-bezier(.2,.8,.2,1)';
  var PULO = 'cubic-bezier(.3,1.6,.5,1)';
  // S.preso: a trade aberta nesta visita (fica como "✓ Aberta" até ele sair da tela).
  var S = { l: [], id: null, h: null, pronto: false, preso: '', q: 'qr', qr: 0, qd: 0, tela: null, dados: false, pediu: false, tarde: false, acabou: false };
  if (TELA) {
    S.tela = TELA.h;
    S.id = TELA.id;
    S.k = TELA.k;
    S.cai = TELA.c ? { id: TELA.c } : null;
  }
  var raiz = document.getElementById('aba-inicio');
  function visivel() { return !raiz.classList.contains('oculto'); }

  // ---------- Os cartões ----------
  function grande(id, icone, ruim, t, corpo, fim, luz) {
    return { id: id, h: '<article class="an-c ini-big">' + (luz ? '<span class="an-luz"><i></i></span>' : '') + '<header><span class="ini-ic' + (ruim ? ' mal' : '') + '">' + ic(icone) + '</span><h2>' + t + '</h2></header>' +
      '<div class="ini-corpo">' + corpo + '</div>' + fim + '</article>' };
  }
  function bot(a, nome, cls) { return '<button type="button" class="btn' + (cls || '') + '" data-faz="' + a + '">' + nome + '</button>'; }
  function fileira(nome, l) {
    return '<div class="ini-fila"><small>' + nome + '</small><div>' + l.map(function (i) {
      return '<span><span class="an-q">' + A.miniatura(i.id) + '</span><span class="v">' + ic('x') + A.curto(i.vb) + '</span></span>';
    }).join('') + '</div></div>';
  }
  function cartoes() {
    var l = [];
    var ids = [];
    S.pedido = A.pedido(S.preso, S.pedido ? S.pedido.chave : S.k);
    if (S.pedido) {
      var p = S.pedido;
      l.push(grande('pedido', 'raio', false, 'Querem um item seu', p.gente + p.lados + p.motivos,
        '<div class="an-pe">' + A.vereditoHtml(p.r) + (A.aberta(p.chave) ? bot('desmarcar', '✓ Aberta', ' sec') : bot('abrir', ic('abre') + 'Abrir trade')) + '</div>', true));
      p.g.rec.concat(p.g.dou).forEach(function (i) { ids.push(i.id); });
    }
    var q = S.pergunta = window.thDiario ? window.thDiario.pergunta() : null;
    if (q) {
      var h = new Date(q.data);
      l.push(grande('pergunta', 'livro', false, 'Você fez esta trade?<small>' + T.dia(q.data) + ', ' + h.getHours() + ':' + ('0' + h.getMinutes()).slice(-2) + '</small>',
        fileira('Você recebeu', q.rec) + '<div class="an-vs">' + ic('troca') + '</div>' + fileira('Você deu', q.dou) +
        '<div class="ini-res ' + (q.g < 0 ? 'neg' : 'pos') + '">' + ic('x') + '<b>' + A.sinal(q.g) + fmtNum(Math.abs(q.g)) + '</b></div>',
        '<div class="ini-dois">' + bot('nao', 'Não', ' sec') + bot('sim', 'Sim') + '</div>'));
      q.rec.concat(q.dou).forEach(function (i) { ids.push(i.id); });
    }
    // Só com o Best conferido agora (o guardado pode ter mudado); o que já está na tela fica.
    var era = S.cai && S.cai.id;
    var caem = A.carteira().filter(function (i) { return i.rk.indexOf('pode cair') >= 0 && (i.id === era || (A.jaPedido(i.id) && !A.pendente(i.id))); });
    var c = S.cai = caem.filter(function (i) { return i.id === era; })[0] || caem[0];
    if (c) {
      var max = Math.max(c.vb, c.rap, 1);
      var usa = !c.hold && A.usa(c.id);
      l.push(grande('cai', 'cai', true, 'Este item pode cair', '<div class="ini-fig"><span class="an-q">' + A.miniatura(c.id) + '<i class="an-cai">' + ic('cai') + '</i></span><strong>' + A.esc(c.nome) + '</strong></div>' +
        '<div class="ini-bars">' + [['Value', c.vb, '--roxo'], ['RAP', c.rap, '--sub']].map(function (b) {
          return '<p><span>' + b[0] + '</span><i><i style="width:' + b[1] / max * 100 + '%;background:var(' + b[2] + ')"></i></i><b>' + fmtNum(b[1]) + '</b></p>';
        }).join('') + '</div>', usa ? '<div class="ini-dois">' + bot('item', 'Ver item', ' sec') + bot('trades', 'Ver trades') + '</div>' : bot('item', 'Ver item')));
      ids.push(c.id);
    }
    A.pedirMiniaturas(ids);
    return l;
  }
  function meio(titulo, texto, a, nome) {
    return '<div class="meio"><span class="ic">' + ic('raio') + '</span><b>' + titulo + '</b><small>' + texto + '</small>' + bot(a, nome) + '</div>';
  }
  function osso(w, h, r) { return '<i class="an-osso" style="width:' + w + ';height:' + h + 'px;border-radius:' + r + 'px"></i>'; }
  function vendo() {
    return '<div class="ini-p"><i></i><i></i><i></i><i></i></div><article class="an-c ini-big"><header>' + osso('46px', 46, 23) + osso('55%', 22, 8) + '</header>' +
      '<div class="ini-corpo" style="align-items:center;gap:18px">' + osso('168px', 168, 28) + '<span class="an-busca" style="padding:0" role="status"><span>Vendo o que tem para hoje…</span></span>' + osso('60%', 18, 8) + '</div>' + osso('100%', 46, 23) + '</article>';
  }
  // Aperta o cartão aos poucos até caber na tela.
  function cabe(e) {
    var h = parseFloat(getComputedStyle(e).minHeight);
    for (var n = 1; n < 5 && e.offsetHeight > h + 1; n++) e.classList.add('ap' + n);
  }
  function indice() {
    for (var n = 0; n < S.l.length; n++) if (S.l[n].id === S.id) return n;
    return 0;
  }
  // O que conta como mudança: a foto entra no lugar sozinha e o "há X min" não redesenha.
  function resumo(h) {
    return String(h).replace(/<img class="thumb" data-im="([^"]*)"[^>]*>/g, '[$1]').replace(/<span class="thumb an-ini" data-th="([^"]*)"[^>]*>[^<]*<\/span>/g, '[$1]')
      .replace(/<small>(há [^<]*|agora)<\/small>/g, '');
  }
  // rumo = 1 ou -1: veio de passar o cartão; x = de onde o dedo soltou.
  function desenhar(rumo, x) {
    if (!visivel()) return;
    var h;
    var n = 0;
    if (!A.PA.meuId) h = meio('Nenhuma conta ainda', 'Só o nome no Roblox, sem senha.', 'conta', 'Escolher conta');
    else if (!S.pronto) {
      h = S.tela || vendo();
      n = h.indexOf('class="ini-p"') < 0 ? 1 : 0;
    } else {
      S.l = cartoes();
      n = S.l.length;
      var i = indice();
      S.id = n ? S.l[i].id : null;
      if (!n) h = meio('Nada para fazer agora', 'Trade boa e aviso aparecem aqui.', 'atualizar', 'Atualizar');
      else if (n === 1) h = S.l[0].h;
      else {
        var viz = function (j, c) { return S.l[(j + n) % n].h.replace('ini-big"', 'ini-big viz ' + c + '" inert aria-hidden="true"'); };
        h = '<div class="ini-p" role="img" aria-label="' + (i + 1) + ' de ' + n + '">' + S.l.map(function (c, j) {
          return '<i>' + (j <= i ? '<s' + (j === i ? ' id="ini-enche"' : '') + '></s>' : '') + '</i>';
        }).join('') + '</div><div class="ini-trilho"><div class="ini-fita">' + S.l[i].h + viz(i + 1, 'dir') + viz(i - 1, 'esq') + '</div></div>';
      }
    }
    if (S.h && !rumo && resumo(S.h) === resumo(h)) return;
    var era = S.h;
    S.h = h;
    A.fecharBalao();
    raiz.style.setProperty('--f', (n === 1 ? 56 : 84) + 'px');
    raiz.innerHTML = h;
    var bs = raiz.querySelectorAll('.ini-big');
    for (var k = 0; k < bs.length; k++) cabe(bs[k]);
    contar();
    var fita = raiz.querySelector('.ini-fita');
    if (rumo && fita) A.anima(fita, [{ transform: 'translateX(' + (rumo * (fita.offsetWidth + 16) + (x || 0)) + 'px)' }, { transform: 'none' }], 0, 380);
    else if (!S.tela && (!era || !raiz.querySelector('.ini-big'))) encher();
  }
  // O que se mexe quando a tela aparece.
  function encher() {
    var c = raiz.querySelector('.ini-big:not(.viz)');
    if (!c) { A.anima(raiz.firstChild, [{ opacity: 0, transform: 'scale(.95)' }, { opacity: 1, transform: 'none' }]); return; }
    A.anima(c, [{ opacity: 0, transform: 'scale(.95)' }, { opacity: 1, transform: 'none' }]);
    function cada(q, f) { var es = c.querySelectorAll(q); for (var n = 0; n < es.length; n++) f(es[n], n); }
    cada('.ini-bars i i', function (e, n) { A.anima(e, [{ clipPath: 'inset(-8px 100% -8px 0)' }, { clipPath: 'inset(-8px 0 -8px 0)' }], n * 70, 700); });
    cada('.ini-fig .an-q,.ini-fila .an-q', function (e, n) { A.anima(e, [{ transform: 'scale(.86)' }, { transform: 'none' }], 80 + n * 50); });
    cada('.ini-ic', function (e) { if (!A.calmo() && e.animate) e.animate([{ transform: 'scale(.6)' }, { transform: 'none' }], { duration: 460, easing: PULO }); });
    A.umAum(c.querySelectorAll('.an-pq.solto li'));
    A.rola(c.querySelector('.ini-res b'));
    A.detalhes(c);
    cada('.btn:not(.sec)', function (e) {
      if (A.calmo() || !e.animate) return;
      var g = document.createElement('i');
      g.className = 'ini-brilho';
      e.appendChild(g);
      g.animate([{ transform: 'translateX(-120%)' }, { transform: 'translateX(420%)' }], { delay: 450, duration: 900, easing: 'ease-in-out', fill: 'both' }).onfinish = function () { g.remove(); };
    });
  }

  // ---------- Passar: sozinho em 5 s ou com o dedo ----------
  // A barrinha para enquanto o dedo está na tela, ou com janela, balão ou mensagem aberta.
  var conto = null;
  var passouEm = -999;
  var dedo = false;
  function contar() {
    if (conto) {
      conto.onfinish = null;
      conto.cancel();
      conto = null;
    }
    var b = document.getElementById('ini-enche');
    if (!b || A.calmo() || !b.animate) return;
    conto = b.animate([{ transform: 'translateX(-100%)' }, { transform: 'none' }], { duration: 5000, fill: 'both' });
    conto.onfinish = function () { passouEm = performance.now(); passar(1); };
    pausar();
  }
  function pausar() {
    if (!conto || conto.playState === 'finished') return;
    var p = dedo || document.hidden || !visivel() || !!document.querySelector('.folha:not(.oculto),#an-bal,.msg,.vira');
    if (p && conto.playState === 'running') conto.pause();
    else if (!p && conto.playState === 'paused') conto.play();
  }
  setInterval(pausar, 100);
  document.addEventListener('pointerdown', function () { dedo = true; pausar(); }, true);
  ['pointerup', 'pointercancel'].forEach(function (t) { document.addEventListener(t, function () { dedo = false; }, true); });
  function passar(d, x) {
    if (S.l.length < 2) return;
    S.id = S.l[(indice() + d + S.l.length) % S.l.length].id;
    desenhar(d, x);
  }
  var mao = null;
  var arrastou = false;
  raiz.addEventListener('pointerdown', function (ev) {
    arrastou = false;
    var f = raiz.querySelector('.ini-fita');
    mao = f && ev.isPrimary && f.contains(ev.target) ? { f: f, x: ev.clientX, y: ev.clientY, id: ev.pointerId, t: ev.timeStamp, d: 0, on: false } : null;
  });
  raiz.addEventListener('pointermove', function (ev) {
    if (!mao || ev.pointerId !== mao.id) return;
    var d = ev.clientX - mao.x;
    var y = Math.abs(ev.clientY - mao.y);
    if (!mao.on) {
      if ((y > 10 && y > Math.abs(d)) || !mao.f.isConnected) { mao = null; return; }
      if (Math.abs(d) < 10) return;
      A.fecharBalao();
      mao.on = true;
      mao.f.setPointerCapture(mao.id);
    }
    mao.d = d;
    mao.f.style.transform = 'translateX(' + d + 'px)';
  });
  function largou(ev) {
    if (!mao || ev.pointerId !== mao.id) return;
    var m = mao;
    mao = null;
    if (!m.on || !m.f.isConnected) return;
    arrastou = true;
    setTimeout(function () { arrastou = false; }, 60);
    var a = Math.abs(m.d);
    if (ev.type === 'pointerup' && (a > 90 || (a > 30 && a / (ev.timeStamp - m.t) > 0.5))) { passar(m.d < 0 ? 1 : -1, m.d); return; }
    m.f.style.transform = '';
    if (!A.calmo() && m.f.animate) m.f.animate([{ transform: 'translateX(' + m.d + 'px)' }, { transform: 'none' }], { duration: 340, easing: LENTO });
  }
  raiz.addEventListener('pointerup', largou);
  raiz.addEventListener('pointercancel', largou);

  // ---------- "Teve Robux?" (depois do Sim) ----------
  function teve(q) {
    S.q = 'qr';
    S.qr = S.qd = 0;
    function guardar(robux) {
      window.thJan.fechar();
      window.thDiario.responder(q.id, true, robux);
    }
    window.thJan.abrir({
      html: function () {
        var nome = S.q === 'qr' ? 'Robux que caiu na conta' : 'Robux que dei';
        var v = S[S.q];
        return window.thJan.topo('Teve Robux?') + '<div class="seg"><button type="button" data-qual="qr" aria-pressed="' + (S.q === 'qr') + '">Recebi</button><button type="button" data-qual="qd" aria-pressed="' + (S.q === 'qd') + '">Dei</button></div>' +
          '<label class="ini-num" style="--n:' + (v ? fmtNum(v).length : 1) + '">' + ic('x') + '<input inputmode="numeric" placeholder="0" value="' + (v ? fmtNum(v) : '') + '" aria-label="' + nome + '" autocomplete="off"></label>' +
          '<div class="an-sol">' + [100, 500, 1000].map(function (n) { return '<button type="button" data-mais="' + n + '">+' + fmtNum(n) + '</button>'; }).join('') + '</div>' +
          '<div class="an-fim"><button type="button" class="btn sec" data-sem="1">Não teve</button><button type="button" class="btn" data-guarda="1">Guardar</button></div>';
      },
      digitar: function (el) {
        S[S.q] = window.thRobux(el);
        el.parentNode.style.setProperty('--n', el.value.length || 1);
      },
      tocar: function (b) {
        if (b.hasAttribute('data-qual')) S.q = b.getAttribute('data-qual');
        else if (b.hasAttribute('data-mais')) S[S.q] = Math.min(9999999, S[S.q] + Number(b.getAttribute('data-mais')));
        else if (b.hasAttribute('data-sem')) { guardar(0); return; } else {
          window.thVira(b, function () { guardar(S.qr - S.qd); });
          return;
        }
        window.thJan.redesenhar();
      },
    });
  }

  // ---------- Toques ----------
  raiz.addEventListener('click', function (ev) {
    var b = ev.target.closest('button');
    // Acabou de arrastar, ou o cartão trocou sozinho debaixo do dedo: não é um toque nele.
    if (!b || arrastou || performance.now() - passouEm < 400) return;
    // Ainda a tela da página anterior: os toques valem quando a conta acabar.
    if (S.tela && !S.pronto) return;
    var p = S.pedido;
    var a = b.getAttribute('data-faz');
    if (a === 'conta') window.thConta();
    else if (a === 'atualizar') {
      S.pronto = false;
      A.buscarAnuncios();
      esperar();
      desenhar();
    } else if (a === 'abrir') {
      S.preso = p.chave;
      A.abrirTrade(p.chave, p.u);
      desenhar();
    } else if (a === 'desmarcar') {
      A.desmarcar(p.chave);
      desenhar();
    } else if (a === 'nao') window.thDiario.responder(S.pergunta.id, false);
    else if (a === 'sim') teve(S.pergunta);
    else if (a === 'item') window.thItem.abrir({ id: S.cai.id, uaid: S.cai.uaid, nome: S.cai.nome, de: raiz.querySelector('.ini-big:not(.viz) .ini-fig .thumb') });
    else if (a === 'trades') A.verTrades(S.cai.uaid);
    else if (b.hasAttribute('data-q')) {
      var q = b.getAttribute('data-q').split(',');
      A.balaoItem(b, p.g[q[0]][Number(q[1])]);
    } else if (b.hasAttribute('data-v')) A.balaoMotivos(b, p.r);
  });
  window.addEventListener('resize', function () {
    var bs = raiz.querySelectorAll('.ini-big');
    for (var n = 0; n < bs.length; n++) {
      bs[n].classList.remove('ap1', 'ap2', 'ap3', 'ap4');
      cabe(bs[n]);
    }
  });

  // ---------- Começo ----------
  // Uma passagem só: carregando até os dados de agora, os anúncios e a conferência acabarem.
  // Depois de 12 s basta ter um cartão já conferido; depois de 60 s, mostra o que houver.
  var esperas = [];
  function esperar() {
    esperas.forEach(clearTimeout);
    S.tarde = S.acabou = false;
    esperas = [
      setTimeout(function () { S.tarde = true; mudou(); }, 12000),
      setTimeout(function () { S.acabou = true; mudou(); }, 60000),
    ];
  }
  function conferir() {
    if (!S.dados && !S.acabou) return false;
    var duvida = A.carteira().filter(A.talvezCaia).map(function (i) { return i.id; });
    if (!S.pediu) {
      S.pediu = true;
      A.pedirLinhas(duvida.filter(function (id, n) { return duvida.indexOf(id) === n; }));
    }
    if (S.acabou) return true;
    var n = cartoes().length;
    if (S.tarde && n) return true;
    return !A.buscandoAnuncios() && A.leuAnuncios() && !A.faltaPedido() && !duvida.some(A.pendente);
  }
  function mudou() {
    if (!S.pronto && A.PA.meuId && conferir()) {
      S.pronto = S.dados = true;
      esperas.forEach(clearTimeout);
      // A tela da página anterior sai: o mesmo resultado entra sem animação.
      if (S.tela) {
        var era = S.h;
        S.h = null;
        desenhar();
        S.tela = S.k = null;
        if (!S.h) S.h = era;
        return;
      }
    }
    A.noFundo('inicio', function () { if (!mao) desenhar(); });
  }
  window.thInicioMudou = mudou;
  // Os dados guardados já são os de agora (painel.js).
  window.thInicioDados = function () { S.dados = true; mudou(); };
  // Para a página que vem no lugar desta.
  window.thInicioTela = function () {
    return S.pronto && S.h ? { h: S.h, id: S.id, k: S.pedido && S.pedido.chave, c: S.cai && S.cai.id } : null;
  };
  window.thAbrirInicio = function () {
    S.preso = '';
    S.h = null;
    desenhar();
  };
  if (A.PA.meuId) {
    esperar();
    setTimeout(function () {
      A.lerAnuncios();
      if (!ESPERA) window.thInicioDados();
    }, 300);
  }
  desenhar();
}

// Vem depois do Avaliar (window.thTrade e window.thJan) e da ficha do item.
function script(dadosJson, ponteJson, minisJson, espera, telaJson) {
  return '<script>\nif (window.thAN && window.thTrade) {\n(' + paginaDiario.toString() + ')(window.thAN, ' + dadosJson + ', ' + minisJson + ', ' + ponteJson + ');\n(' +
    paginaInicio.toString() + ')(window.thAN, ' + !!espera + ', ' + telaJson + ');\n}\n</script>';
}

module.exports = {
  detectar, responder, adicionarManual, apagar, copiar, voltar, paraPagina, idsDaPagina,
  secaoInicio, secao, css, script,
};
