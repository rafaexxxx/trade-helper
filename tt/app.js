// Trade Test (TT): laboratório separado do Trade Helper. Carregado por tt/colar.js.
// Só lê os arquivos do Trade Helper; tudo que grava fica em Library/trade-test/.
// Não envia trade, não posta anúncio e não usa login, cookie, senha nem token.

const PONTE = 'https://trade-test.invalid/';
const URL_ANUNCIOS = 'https://www.rolimons.com/tradeads';
const MIN = 60000;
const HORA = 60 * MIN;
const PULSO_MIN = 15;
const PULSOS_MAX = 300; // por origem
const LEMBRETE_MIN = 15;
const PREF_LEMBRETE = 'tt-lembrete-';
const ID_BOTOES = 'tt-botoes';
// O iOS guarda 64 avisos pendentes no Scriptable inteiro; sobra folga para o Trade Helper.
const PENDENTES_MAX = 60;
const ABERTAS_MAX = 100;
const ANUNCIO_MAX_H = 6;
const VISTO_H = 24; // quem foi aberto ou pulado volta para a fila depois disto
const HOLD_ROBLOX_H = 6; // idade máxima do inventário do Roblox para valer o "em hold"
const TESTES = {
  pulso: 'Segundo plano',
  lembrete: 'Lembrete de 15 em 15 min',
  botoes: 'Aviso com botões',
  safari: 'Abrir trade pelo Safari',
  dentro: 'Abrir trade dentro do TT',
};

const fm = FileManager.local();
let DIR = '';

// ---------- Arquivos ----------
function lerArquivo(dir, nome) {
  for (const fim of ['.json', '.tmp', '.bak']) {
    const p = fm.joinPath(dir, nome + fim);
    try {
      if (fm.fileExists(p)) return JSON.parse(fm.readString(p));
    } catch (e) {
      // quebrado: tenta o próximo
    }
  }
  return null;
}
const ler = (nome) => lerArquivo(DIR, nome);

// Escreve à parte e só depois troca: se o iOS matar no meio, sobra o .tmp ou o .bak.
function gravar(nome, dados) {
  const p = fm.joinPath(DIR, nome + '.json');
  const tmp = fm.joinPath(DIR, nome + '.tmp');
  const bak = fm.joinPath(DIR, nome + '.bak');
  fm.writeString(tmp, JSON.stringify(dados));
  if (fm.fileExists(p)) {
    if (fm.fileExists(bak)) fm.remove(bak);
    fm.move(p, bak);
  }
  fm.move(tmp, p);
}

function anotarErro(onde, e) {
  try {
    const l = ler('erros');
    const novo = { t: Date.now(), o: onde, m: String((e && e.message) || e).slice(0, 300) };
    gravar('erros', (Array.isArray(l) ? l : []).concat([novo]).slice(-20));
  } catch (e2) {
    // sem anotar
  }
}

const objeto = (x) => (x && typeof x === 'object' && !Array.isArray(x) ? x : {});
const doisDig = (n) => String(n).padStart(2, '0');
function hora(ms) {
  const d = new Date(ms);
  return doisDig(d.getHours()) + ':' + doisDig(d.getMinutes());
}
function dia(ms) {
  const d = new Date(ms);
  return d.getFullYear() + '-' + doisDig(d.getMonth() + 1) + '-' + doisDig(d.getDate());
}
const diaHora = (ms) => dia(ms).slice(8) + '/' + dia(ms).slice(5, 7) + ' ' + hora(ms);
function duracao(ms) {
  if (ms < MIN) return Math.max(0, Math.round(ms / 1000)) + ' s';
  const m = Math.round(ms / MIN);
  if (m < 60) return m + ' min';
  return Math.floor(m / 60) + ' h' + (m % 60 ? ' ' + doisDig(m % 60) : '');
}

// ---------- 1. Pulso ----------
// Cada pulso: [ms, 'w' (widget) ou 'a' (Atalhos), 1 se rodou com o app aberto].
function lerPulsos() {
  const l = ler('pulsos');
  return Array.isArray(l) ? l.filter((p) => Array.isArray(p) && p[0] > 0) : [];
}

function registrarPulso(origem) {
  const o = origem === 'widget' ? 'w' : 'a';
  const lista = lerPulsos();
  lista.push([Date.now(), o, config.runsInApp ? 1 : 0]);
  const daOrigem = lista.filter((p) => p[1] === o).slice(-PULSOS_MAX);
  const nova = lista.filter((p) => p[1] !== o).concat(daOrigem).sort((x, y) => x[0] - y[0]);
  gravar('pulsos', nova);
  return nova;
}

function resumoPulsos(lista, o) {
  const t = lista.filter((p) => p[1] === o).map((p) => p[0]);
  let maior = null;
  let menor = null;
  for (let k = 1; k < t.length; k++) {
    const d = t[k] - t[k - 1];
    if (maior === null || d > maior) maior = d;
    if (menor === null || d < menor) menor = d;
  }
  return {
    n: t.length,
    ultimo: t.length ? diaHora(t[t.length - 1]) : null,
    maior: maior === null ? null : duracao(maior),
    menor: menor === null ? null : duracao(menor),
  };
}

const enderecoTT = () => 'scriptable:///run/' + encodeURIComponent(Script.name());

function montarWidget(lista) {
  const agora = Date.now();
  const w = new ListWidget();
  w.refreshAfterDate = new Date(agora + PULSO_MIN * MIN);
  w.url = enderecoTT();
  if (config.runsInAccessoryWidget) {
    w.addText('TT ' + hora(agora));
    return w;
  }
  w.backgroundColor = new Color('#000000');
  w.setPadding(14, 14, 14, 14);
  const texto = (s, fonte, cor) => {
    const t = w.addText(s);
    t.font = fonte;
    t.textColor = new Color(cor);
    t.lineLimit = 1;
    t.minimumScaleFactor = 0.6;
  };
  texto('Último pulso', Font.semiboldRoundedSystemFont(13), '#9a9aa1');
  texto(hora(agora), Font.blackRoundedSystemFont(40), '#7ee0ae');
  // Conta sozinho na tela, mesmo que o iOS não rode o script de novo.
  const d = w.addDate(new Date(agora));
  d.applyRelativeStyle();
  d.font = Font.semiboldRoundedSystemFont(13);
  d.textColor = new Color('#f5f5f7');
  d.lineLimit = 1;
  w.addSpacer();
  const n = lista.filter((p) => p[1] === 'w' && p[0] > agora - 24 * HORA).length;
  texto(n + ' em 24 h', Font.boldRoundedSystemFont(13), '#b8a6ff');
  return w;
}

// Sem rede e sem tela.
function pulsar(origem) {
  let lista = [];
  try {
    lista = registrarPulso(origem);
  } catch (e) {
    anotarErro('pulso ' + origem, e);
    lista = lerPulsos();
  }
  if (origem === 'widget') Script.setWidget(montarWidget(lista));
  else Script.setShortcutOutput('Pulso ' + hora(Date.now()));
}

// ---------- Estado do TT ----------
function lerEstado() {
  const d = objeto(ler('estado'));
  return {
    votos: objeto(d.votos), // teste -> { r: 'sim' | 'nao', t }
    vistos: objeto(d.vistos), // userId -> { t, a: 'abriu' | 'pulou' }
    nunca: objeto(d.nunca), // userId -> { n: nome, t }
    dia: objeto(d.dia), // { d, n }: abertas pelo TT no dia
    modo: d.modo === 'dentro' ? 'dentro' : 'safari',
    lembrete: d.lembrete && d.lembrete.ini > 0 ? d.lembrete : null, // { ini, n }
  };
}

function abertasHoje(est) {
  return est.dia.d === dia(Date.now()) ? Number(est.dia.n) || 0 : 0;
}

// ---------- 2 e 3. Avisos ----------
const esperar = (ms) => new Promise((ok) => { Timer.schedule(ms, false, () => ok(null)); });

async function idsPendentes() {
  const r = await Promise.race([Notification.allPending(), esperar(3000)]);
  if (!r) throw new Error('o iOS não respondeu a lista de avisos');
  return r.map((n) => String((n && n.identifier) || ''));
}
const ehLembrete = (id) => id.indexOf(PREF_LEMBRETE) === 0;

function novoAviso(id, titulo, corpo) {
  const n = new Notification();
  n.identifier = id;
  n.threadIdentifier = 'trade-test';
  n.title = titulo;
  n.body = corpo;
  n.openURL = URL_ANUNCIOS;
  return n;
}

// Os ids são fixos (1..n): agendar de novo substitui, não duplica.
async function agendarLembretes(est, horas) {
  const ids = await idsPendentes();
  const outros = ids.filter((id) => !ehLembrete(id)).length;
  const quer = (horas * 60) / LEMBRETE_MIN;
  const n = Math.min(quer, PENDENTES_MAX - outros);
  if (n <= 0) throw new Error('já há ' + outros + ' avisos na fila do iPhone, sem espaço para mais');
  const ini = Date.now();
  try {
    for (let k = 1; k <= n; k++) {
      const x = novoAviso(PREF_LEMBRETE + k, 'Hora do trade ad', 'Toque para abrir os Trade Ads. Aviso ' + k + ' de ' + n + '.');
      x.setTriggerDate(new Date(ini + k * LEMBRETE_MIN * MIN));
      await x.schedule();
    }
    const sobra = ids.filter((id) => ehLembrete(id) && Number(id.slice(PREF_LEMBRETE.length)) > n);
    if (sobra.length) await Notification.removePending(sobra);
  } catch (e) {
    await cancelarLembretes(est);
    throw e;
  }
  est.lembrete = { ini, n };
  gravar('estado', est);
  return n < quer ? 'Só couberam ' + n + ' avisos' : n + ' avisos agendados';
}

async function cancelarLembretes(est) {
  const meus = (await idsPendentes()).filter(ehLembrete);
  if (meus.length) await Notification.removePending(meus);
  est.lembrete = null;
  gravar('estado', est);
}

async function mandarBotoes() {
  const ids = (await idsPendentes()).filter((id) => id !== ID_BOTOES);
  if (ids.length >= PENDENTES_MAX) throw new Error('a fila de avisos do iPhone está cheia');
  const n = novoAviso(ID_BOTOES, 'Teste dos botões', 'Segure este aviso. Aparecem 2 botões?');
  n.addAction('Abrir Trade Ads', URL_ANUNCIOS, false);
  n.addAction('Abrir o Trade Test', enderecoTT(), false);
  n.setTriggerDate(new Date(Date.now() + 10000));
  await n.schedule();
}

async function verLembretes(est) {
  if (!est.lembrete) return null;
  const { ini, n } = est.lembrete;
  const passo = LEMBRETE_MIN * MIN;
  const k = Math.floor((Date.now() - ini) / passo) + 1;
  if (k > n) return null;
  let faltam = n - k + 1;
  try {
    faltam = (await idsPendentes()).filter(ehLembrete).length;
  } catch (e) {
    // sem a lista do iOS: vale a conta
  }
  if (!faltam) return null;
  return { proximo: hora(ini + Math.max(k, 1) * passo), fim: hora(ini + n * passo), faltam };
}

// ---------- 4. Fila (somente leitura dos dados do Trade Helper) ----------
let TH = null; // { falta } ou { eu, meus, catalogo, anuncios, alvos, fotos }

function lerTradeHelper() {
  const dir = fm.joinPath(fm.joinPath(fm.libraryDirectory(), 'trade-helper'), 'dados');
  if (!fm.fileExists(dir)) return { falta: 'tudo' };
  const eu = Number(objeto(lerArquivo(dir, 'ajustes')).userId) || 0;
  const catalogo = objeto(objeto(objeto(lerArquivo(dir, 'cache_catalogo')).dados).items);
  if (!eu || !Object.keys(catalogo).length) return { falta: 'tudo' };

  // Cópias livres (fora do hold) de cada item meu: { assetId: quantidade }.
  const rolimons = objeto(objeto(lerArquivo(dir, 'cache_jogador_' + eu)).dados);
  const salvoRoblox = objeto(lerArquivo(dir, 'cache_inventario_' + eu));
  const roblox = objeto(salvoRoblox.dados).itens;
  const itensRoblox = Array.isArray(roblox) ? roblox : [];
  const meus = {};
  if (rolimons.assets) {
    const presos = {};
    for (const u of Array.isArray(rolimons.holds) ? rolimons.holds : []) presos[String(u)] = 1;
    if (Date.now() - Number(salvoRoblox.salvoEm) <= HOLD_ROBLOX_H * HORA) {
      for (const x of itensRoblox) if (x && x.isOnHold) presos[String(x.userAssetId)] = 1;
    }
    for (const id of Object.keys(rolimons.assets)) {
      const copias = rolimons.assets[id];
      const livres = (Array.isArray(copias) ? copias : []).filter((u) => !presos[String(u)]).length;
      if (livres) meus[id] = livres;
    }
  } else {
    for (const x of itensRoblox) if (x && x.assetId && !x.isOnHold) meus[x.assetId] = (meus[x.assetId] || 0) + 1;
  }
  if (!rolimons.assets && !itensRoblox.length) return { falta: 'tudo' };
  // Desmarcados em "Meus itens" no Trade Helper: ele não quer trocar.
  const fora = objeto(lerArquivo(dir, 'meusitens'))[String(eu)];
  for (const id of Array.isArray(fora) ? fora : []) delete meus[String(id)];

  const anuncios = objeto(lerArquivo(dir, 'anuncios')).lista;
  if (!Array.isArray(anuncios) || !anuncios.length) return { falta: 'anuncios' };
  const alvos = {};
  const ids = objeto(lerArquivo(dir, 'alvos')).ids;
  for (const id of Array.isArray(ids) ? ids : []) alvos[String(id)] = 1;
  return { eu, meus, catalogo, anuncios, alvos, fotos: objeto(lerArquivo(dir, 'miniaturas')) };
}

function relerTradeHelper() {
  try {
    TH = lerTradeHelper();
  } catch (e) {
    anotarErro('ler Trade Helper', e);
    TH = { falta: 'tudo' };
  }
}

function descreverItem(id) {
  // [nome, sigla, rap, value, default_value, demanda, tendência, projected, hyped, rare]
  const r = TH.catalogo[id];
  const l = Array.isArray(r) ? r : [];
  const temValue = Number(l[3]) > 0;
  const f = objeto(TH.fotos[id]).url;
  return {
    nome: String(l[0] || 'Item ' + id),
    valor: temValue ? Number(l[3]) : Math.max(Number(l[2]) || 0, 0),
    rap: !temValue, // sem value: o número mostrado é o RAP
    projected: l[7] === 1,
    foto: /^https:\/\//.test(String(f)) ? String(f) : null,
  };
}

let atualId = 0; // quem está no cartão: não troca sozinho quando chegam anúncios novos

// Um anúncio por pessoa: primeiro os que ele atende inteiros, depois os que dão um alvo, depois os novos.
function montarFila(est) {
  if (TH.falta) return { estado: TH.falta };
  const agora = Date.now();
  const porPessoa = {};
  let recentes = 0;
  let tratados = 0;
  let pulados = 0;
  const melhor = (a, b) => b.completo - a.completo || b.alvo - a.alvo || b.ms - a.ms;
  for (const ad of TH.anuncios) {
    if (!Array.isArray(ad) || ad.length < 8 || !Array.isArray(ad[4]) || !Array.isArray(ad[6])) continue;
    const u = Number(ad[2]);
    const ms = Number(ad[1]);
    if (!(u > 0) || u === TH.eu || !(agora - ms <= ANUNCIO_MAX_H * HORA)) continue;
    recentes++;
    const resto = {};
    const tenho = ad[6].map((id) => {
      if (resto[id] === undefined) resto[id] = TH.meus[id] || 0;
      return resto[id]-- > 0;
    });
    const quantos = tenho.filter(Boolean).length;
    if (!quantos) continue;
    const c = { u, ms, ad, tenho, quantos, completo: quantos === tenho.length ? 1 : 0, alvo: ad[4].some((id) => TH.alvos[id]) ? 1 : 0 };
    if (!porPessoa[u] || melhor(c, porPessoa[u]) < 0) porPessoa[u] = c;
  }
  const lista = [];
  for (const u of Object.keys(porPessoa)) {
    const v = est.vistos[u];
    if (est.nunca[u]) tratados++;
    else if (v && agora - v.t < VISTO_H * HORA) {
      tratados++;
      if (v.a === 'pulou') pulados++;
    } else lista.push(porPessoa[u]);
  }
  if (!lista.length) {
    atualId = 0;
    return { estado: tratados ? 'zerada' : recentes ? 'nada' : 'velhos', pulados };
  }
  lista.sort(melhor);
  const c = lista.find((x) => x.u === atualId) || lista[0];
  atualId = c.u;
  const pede = c.ad[6].map((id, k) => Object.assign(descreverItem(id), { falta: !c.tenho[k] }));
  const da = c.ad[4].map((id) => Object.assign(descreverItem(id), { alvo: !!TH.alvos[id] }));
  const robux = Math.max(Number(c.ad[5]) || 0, 0);
  const soma = (l) => l.reduce((s, i) => s + i.valor, 0);
  return {
    estado: 'ok',
    total: lista.length,
    pessoa: {
      u: c.u,
      nome: String(c.ad[3] || 'Usuário ' + c.u),
      idade: duracao(Math.max(agora - c.ms, 0)),
      tenho: c.quantos,
      de: pede.length,
      pede,
      da,
      robux,
      totalPede: soma(pede),
      totalDa: soma(da),
      tags: (Array.isArray(c.ad[7]) ? c.ad[7] : []).map(String).slice(0, 4),
    },
  };
}

// ---------- Tela ----------
const serializar = (x) => JSON.stringify(x === undefined ? null : x)
  .replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');

async function montarEstado(est, aviso) {
  const agora = Date.now();
  const pulsos = lerPulsos();
  const ult = pulsos.length ? pulsos[pulsos.length - 1][0] : 0;
  const votos = {};
  for (const id of Object.keys(TESTES)) if (est.votos[id]) votos[id] = est.votos[id].r;
  return {
    aviso: aviso || null,
    pulso: {
      hora: ult ? (dia(ult) === dia(agora) ? hora(ult) : diaHora(ult)) : null,
      ha: ult ? duracao(Math.max(agora - ult, 0)) : null,
      // Posição de 0 (24 h atrás) a 1 (agora).
      riscos: pulsos.filter((p) => p[0] > agora - 24 * HORA && p[0] <= agora).map((p) => [1 - (agora - p[0]) / (24 * HORA), p[1]]),
      w: resumoPulsos(pulsos, 'w'),
      a: resumoPulsos(pulsos, 'a'),
    },
    lembrete: await verLembretes(est),
    votos,
    testes: Object.keys(TESTES).length,
    modo: est.modo,
    abertas: abertasHoje(est),
    maximo: ABERTAS_MAX,
    fila: montarFila(est),
    nunca: Object.keys(est.nunca).map((u) => ({ u, nome: String(objeto(est.nunca[u]).n || u) })),
  };
}

async function textoRelatorio(est, ctx) {
  const pulsos = lerPulsos();
  const L = ['Trade Test, relatório de ' + diaHora(Date.now())];
  L.push('Código ' + String(ctx.sha).slice(0, 7) + ', loader v' + ctx.loaderVersao);
  L.push(Device.model() + ', ' + Device.systemName() + ' ' + Device.systemVersion());
  L.push('', 'Testes:');
  for (const id of Object.keys(TESTES)) {
    const v = est.votos[id];
    L.push('- ' + TESTES[id] + ': ' + (v ? (v.r === 'sim' ? 'Funcionou' : 'Não funcionou') + ' (' + diaHora(v.t) + ')' : 'sem resposta'));
  }
  L.push('', 'Pulsos:');
  for (const [o, nome] of [['w', 'Widget'], ['a', 'Atalhos']]) {
    const r = resumoPulsos(pulsos, o);
    const dele = pulsos.filter((p) => p[1] === o);
    L.push('- ' + nome + ': ' + r.n + (r.n ? ', último ' + r.ultimo : '') + (r.maior ? ', maior intervalo ' + r.maior + ', menor ' + r.menor : ''));
    if (r.n) L.push('  Últimos: ' + dele.slice(-30).map((p) => diaHora(p[0]) + (p[2] ? ' (com o app aberto)' : '')).join(', '));
  }
  let pend = 'o iOS não respondeu';
  try {
    const ids = await idsPendentes();
    pend = ids.filter(ehLembrete).length + ' do lembrete, ' + ids.length + ' no Scriptable inteiro';
  } catch (e) {
    // fica o texto acima
  }
  L.push('', 'Avisos pendentes: ' + pend);
  const f = montarFila(est);
  L.push('Fila: ' + (f.estado === 'ok' ? f.total + ' pessoas' : f.estado) + '; abertas hoje: ' + abertasHoje(est) + '; nunca mais: ' + Object.keys(est.nunca).length);
  const erros = ler('erros');
  if (Array.isArray(erros) && erros.length) {
    L.push('', 'Erros:');
    for (const x of erros) L.push('- ' + diaHora(x.t) + ' [' + x.o + '] ' + x.m);
  }
  return L.join('\n');
}

function lerPedido(url) {
  const partes = url.slice(PONTE.length).split('?');
  const r = { acao: partes[0] };
  for (const par of (partes[1] || '').split('&')) {
    const k = par.indexOf('=');
    if (k < 1) continue;
    try {
      r[par.slice(0, k)] = decodeURIComponent(par.slice(k + 1));
    } catch (e) {
      // parâmetro quebrado: ignora
    }
  }
  return r;
}

// Faz o que a página pediu. Devolve { aviso, abrir } (abrir = userId da trade).
async function atender(p, est, ctx) {
  const agora = Date.now();
  // Toque repetido chega com quem já saiu do cartão: não faz nada.
  const pessoa = () => {
    const f = montarFila(est);
    return f.estado === 'ok' && String(f.pessoa.u) === p.u ? f.pessoa : null;
  };
  const marcar = (u, a) => {
    for (const k of Object.keys(est.vistos)) if (agora - est.vistos[k].t >= VISTO_H * HORA) delete est.vistos[k];
    est.vistos[u] = { t: agora, a };
  };
  switch (p.acao) {
    case 'voto':
      if (!TESTES[p.id]) return {};
      if (est.votos[p.id] && est.votos[p.id].r === p.r) delete est.votos[p.id];
      else est.votos[p.id] = { r: p.r === 'sim' ? 'sim' : 'nao', t: agora };
      gravar('estado', est);
      return {};
    case 'lembrar':
      return { aviso: await agendarLembretes(est, p.h === '4' ? 4 : 2) };
    case 'cancelar':
      await cancelarLembretes(est);
      return { aviso: 'Lembretes cancelados' };
    case 'avisar':
      await mandarBotoes();
      return { aviso: 'Chega em 10 s. Bloqueie a tela.' };
    case 'modo':
      est.modo = p.m === 'dentro' ? 'dentro' : 'safari';
      gravar('estado', est);
      return {};
    case 'abrir': {
      const x = pessoa();
      if (!x) return {};
      const n = abertasHoje(est);
      if (n >= ABERTAS_MAX) return { aviso: 'Chegou nas ' + ABERTAS_MAX + ' de hoje' };
      est.dia = { d: dia(agora), n: n + 1 };
      marcar(x.u, 'abriu');
      gravar('estado', est); // antes de abrir: o iOS pode suspender o Scriptable depois
      return { abrir: x.u };
    }
    case 'pular': {
      const x = pessoa();
      if (!x) return {};
      marcar(x.u, 'pulou');
      gravar('estado', est);
      return {};
    }
    case 'nunca': {
      const x = pessoa();
      if (!x) return {};
      est.nunca[x.u] = { n: x.nome, t: agora };
      gravar('estado', est);
      return { aviso: x.nome + ' não aparece mais' };
    }
    case 'desfazer':
      if (!est.nunca[p.u]) return {};
      delete est.nunca[p.u];
      gravar('estado', est);
      return { aviso: 'Voltou para a fila' };
    case 'pulados':
      for (const u of Object.keys(est.vistos)) if (est.vistos[u].a === 'pulou') delete est.vistos[u];
      gravar('estado', est);
      return {};
    case 'reler':
      relerTradeHelper();
      return { aviso: 'Dados relidos' };
    case 'copiar':
      Pasteboard.copyString(await textoRelatorio(est, ctx));
      return { aviso: 'Copiado. Cole no chat.' };
    case 'erro':
      anotarErro('página', p.msg || '?');
      return {};
    default: // 'atualizar': só devolve o estado novo
      return {};
  }
}

function abrirTrade(u, modo) {
  const url = 'https://www.roblox.com/users/' + u + '/trade';
  if (modo === 'dentro') {
    // Só termina quando ele fecha a página: não esperar aqui.
    Promise.resolve(Safari.openInApp(url, true)).catch((e) => anotarErro('openInApp', e));
  } else Safari.open(url);
}

async function abrirTela(ctx) {
  const est = lerEstado();
  relerTradeHelper();
  const inicial = await montarEstado(est, ctx.aviso);
  const wv = new WebView();
  let fechada = false;
  let mostrada = false;
  let fila = Promise.resolve();
  let ultimo = '';

  async function mandar(aviso) {
    if (fechada || !mostrada) return; // nada de evaluateJavaScript antes do present
    const js = 'window.receber ? window.receber(' + serializar(await montarEstado(est, aviso)) + ') : 0';
    await Promise.race([Promise.resolve(wv.evaluateJavaScript(js, false)).catch(() => null), esperar(2000)]);
  }

  wv.shouldAllowRequest = (req) => {
    const url = (req && req.url) || '';
    if (url.indexOf(PONTE) !== 0) return true;
    const p = lerPedido(url);
    if (p.t === ultimo) return false; // o mesmo pedido duas vezes
    ultimo = p.t;
    fila = fila.then(async () => {
      let r;
      try {
        r = await atender(p, est, ctx);
      } catch (e) {
        anotarErro(p.acao, e);
        r = { aviso: 'Não deu: ' + ((e && e.message) || e) };
      }
      // Erro da página não tem resposta: redesenhar poderia dar o mesmo erro sem parar.
      if (p.acao !== 'erro') await mandar(r.aviso);
      if (r.abrir) abrirTrade(r.abrir, est.modo);
    }).catch((e) => anotarErro('tela', e));
    return false;
  };

  // Carrega antes de mostrar; foto lenta não segura a abertura.
  await Promise.race([Promise.resolve(wv.loadHTML(html(inicial))).catch((e) => anotarErro('loadHTML', e)), esperar(4000)]);
  const tela = wv.present(true);
  mostrada = true;
  await tela;
  fechada = true;
  await Promise.race([fila, esperar(5000)]); // termina de gravar ou agendar o que faltou
}

const CSS = `
:root{color-scheme:dark;--preto:#000;--carvao:#0e0e10;--grafite:#1c1c20;--risco:#2e2e34;--luz:#f5f5f7;--cinza:#a0a0a8;
  --menta:#7ee0ae;--anil:#9fb0ff;--lilas:#b8a6ff;--rosa:#ff8fa3;--laranja:#ff9f5a}
*{box-sizing:border-box;-webkit-tap-highlight-color:transparent}
html{background:var(--preto);-webkit-text-size-adjust:100%}
body{margin:0 auto;max-width:560px;color:var(--luz);font:600 15px/1.35 ui-rounded,"SF Pro Rounded",-apple-system,system-ui,sans-serif;font-variant-numeric:tabular-nums;
  padding:max(18px,env(safe-area-inset-top)) max(12px,env(safe-area-inset-right)) calc(28px + env(safe-area-inset-bottom)) max(12px,env(safe-area-inset-left))}
h1,h2,p,ol,ul{margin:0;padding:0}
h1{padding:4px 6px 14px;font-size:38px;font-weight:900;line-height:1;letter-spacing:-.03em}
h2{font-size:17px;font-weight:800;line-height:1.15}
button{margin:0;min-height:44px;padding:0 14px;border:0;border-radius:14px;background:var(--grafite);color:var(--luz);font:inherit;font-weight:800;touch-action:manipulation}
button:active{transform:scale(.97)}
button:focus-visible{outline:3px solid var(--luz);outline-offset:2px}
button:disabled{opacity:.45}
.mosaico{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:8px}
.t{display:flex;flex-direction:column;gap:12px;min-width:0;padding:16px;border-radius:24px}
.larga{grid-column:1/-1}
.escura{background:var(--carvao);border:1px solid var(--risco)}
.cor{color:#000}
.cor button{padding:0 8px;background:#000;color:var(--luz)}
.mini{font-size:13px;line-height:1.3}
.cinza{color:var(--cinza)}

.p-topo{display:flex;align-items:flex-end;justify-content:space-between;gap:12px}
.p-hora{display:block;margin-top:4px;color:var(--menta);font-size:44px;font-weight:900;line-height:1;letter-spacing:-.03em}
.p-hora.longa{font-size:30px}
.ecg{display:block;width:100%;height:76px}
.ecg path{fill:none;stroke-width:2;stroke-linejoin:round;vector-effect:non-scaling-stroke}
.eixo{display:flex;justify-content:space-between;margin-top:-8px}
.origens{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.origem{min-width:0;padding:12px;border-radius:16px;background:var(--grafite)}
.origem b{display:block;font-size:26px;font-weight:900;line-height:1.1}
.origem.w b{color:var(--menta)}.origem.a b{color:var(--lilas)}
.passos{display:flex;flex-direction:column;gap:10px;padding:14px;border-radius:16px;background:var(--grafite);font-size:14px}
.passos ol{padding-left:20px}
.passos li{margin:4px 0}

.lemb{grid-row:span 2;background:var(--anil)}
.lemb .hs{display:flex;flex:1;flex-direction:column;gap:8px}
.lemb .hs button{flex:1;min-height:72px;border-radius:18px;font-size:30px;font-weight:900}
.lemb .prox{display:block;font-size:34px;font-weight:900;line-height:1;letter-spacing:-.02em}
.bot{background:var(--lilas)}
.cont{gap:8px;background:var(--rosa)}
.cont b{font-size:34px;font-weight:900;line-height:1}
.pontos{display:grid;grid-template-columns:repeat(10,1fr);gap:4px}
.pontos i{aspect-ratio:1;border-radius:50%;background:rgba(0,0,0,.2)}
.pontos i.on{background:#000}

.voto{display:flex;flex-direction:column;gap:6px;margin-top:auto}
.voto div{display:flex;gap:6px}
.voto button{flex:1;min-width:0;padding:0 4px;background:transparent;border:2px solid var(--risco)}
.cor .voto button{background:transparent;border-color:rgba(0,0,0,.45);color:#000}
.voto button.on{background:var(--luz);border-color:var(--luz);color:#000}
.cor .voto button.on{background:#000;border-color:#000;color:var(--luz)}

.f-topo{display:flex;align-items:center;justify-content:space-between;gap:10px}
.quem{font-size:26px;font-weight:900;line-height:1.1;letter-spacing:-.02em;overflow-wrap:anywhere}
.sub{display:flex;flex-wrap:wrap;gap:4px 12px;margin-top:6px;font-size:14px}
.tudo{color:var(--menta)}.parte{color:var(--laranja)}
.lados{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:8px}
.lado{min-width:0;padding:10px;border-radius:18px;background:var(--grafite)}
.lado h3{display:flex;flex-direction:column;margin:0 0 8px;font-size:13px;font-weight:700;color:var(--cinza)}
.lado h3 b{color:var(--luz);font-size:21px;font-weight:900;line-height:1.15}
.it{display:flex;align-items:center;gap:8px;padding:5px 0}
.it .ft{flex:none;display:grid;place-items:center;width:44px;height:44px;border-radius:12px;background:#2b2b31;overflow:hidden;font-size:18px;font-weight:900}
.it img{display:block;width:100%;height:100%;object-fit:contain}
.it div{min-width:0}
.it span{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;font-size:13px;font-weight:700;line-height:1.2}
.it small{display:block;font-size:12px;color:var(--cinza)}
.it.falta .ft,.it.falta span{opacity:.45}
.it .al{color:var(--menta)}.it .pj{color:var(--laranja)}
.modo{display:flex;gap:4px;padding:4px;border-radius:18px;background:var(--grafite)}
.modo button{flex:1;background:transparent;color:var(--cinza)}
.modo button.on{background:var(--luz);color:#000}
.abrir{min-height:60px;border-radius:20px;background:var(--menta);color:#000;font-size:20px;font-weight:900}
.dupla{display:flex;gap:8px}
.dupla button{flex:1}
.vazio{display:flex;flex-direction:column;gap:6px;padding:10px 0}
.vazio b{font-size:22px;font-weight:900;line-height:1.15}
.nunca{list-style:none;border-radius:16px;background:var(--grafite)}
.nunca li{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:4px 4px 4px 14px}
.nunca span{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.nunca button{flex:none;color:var(--menta)}
.rel{background:var(--luz)}
.toast{position:fixed;left:16px;right:16px;bottom:calc(20px + env(safe-area-inset-bottom));z-index:5;max-width:420px;margin:0 auto;padding:14px 18px;border-radius:18px;background:var(--luz);color:#000;font-weight:800;text-align:center;pointer-events:none;opacity:0;transform:translateY(12px);transition:opacity .18s,transform .18s}
.toast.on{opacity:1;transform:none}
@media (prefers-reduced-motion:reduce){.toast{transition:none}button:active{transform:none}}
`;

// Roda DENTRO da página (injetada por toString): não usa nada de fora dela.
function pagina(PONTE, S) {
  var abertos = {}; // partes que ele abriu: 'passos', 'nunca'
  var ocupado = 0;
  var seq = 0;
  var tempoToast = null;
  var $ = function (id) { return document.getElementById(id); };
  function e(s) {
    return String(s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; });
  }
  function num(n) {
    return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  }

  function pedir(acao, dados) {
    var q = 't=' + Date.now() + '-' + (++seq);
    for (var k in dados || {}) q += '&' + k + '=' + encodeURIComponent(dados[k]);
    var f = document.createElement('iframe');
    f.style.display = 'none';
    f.src = PONTE + acao + '?' + q;
    document.body.appendChild(f);
    setTimeout(function () { if (f.parentNode) f.parentNode.removeChild(f); }, 3000);
  }

  function voto(id, sobre) {
    var v = S.votos[id];
    var b = function (r, txt, rot) {
      return '<button type="button" data-a="voto" data-id="' + id + '" data-r="' + r + '" aria-label="' + rot + '" aria-pressed="' + (v === r) + '"' +
        (v === r ? ' class="on"' : '') + '>' + txt + '</button>';
    };
    return '<div class="voto"><span class="mini">' + (sobre || 'Funcionou?') + '</span><div>' + b('sim', 'Sim', 'Funcionou') + b('nao', 'Não', 'Não funcionou') + '</div></div>';
  }

  // Um batimento por pulso: widget para cima, Atalhos para baixo.
  function ecg(riscos) {
    var s = '<svg class="ecg" viewBox="0 0 320 76" preserveAspectRatio="none" role="img" aria-label="' + riscos.length + ' pulsos nas últimas 24 horas">' +
      '<path stroke="#2e2e34" d="M0 42H320"/>';
    riscos.forEach(function (r) {
      var x = 4 + r[0] * 312;
      var p = function (dx, y) { return (x + dx).toFixed(1) + ' ' + y; };
      s += r[1] === 'w'
        ? '<path stroke="#7ee0ae" d="M' + p(-3, 42) + 'L' + p(-1, 6) + 'L' + p(1, 50) + 'L' + p(3, 42) + '"/>'
        : '<path stroke="#b8a6ff" d="M' + p(-3, 42) + 'L' + p(-1, 72) + 'L' + p(1, 34) + 'L' + p(3, 42) + '"/>';
    });
    return s + '</svg><div class="eixo mini cinza"><span>24 h atrás</span><span>agora</span></div>';
  }

  function origem(classe, nome, r) {
    return '<div class="origem ' + classe + '"><span class="mini">' + nome + '</span><b>' + r.n + '</b><div class="mini cinza">' +
      (r.n ? 'último ' + r.ultimo : 'nenhum pulso') +
      (r.maior ? '<br>maior intervalo ' + r.maior + '<br>menor intervalo ' + r.menor : '') + '</div></div>';
  }

  function tPulso() {
    var p = S.pulso;
    var ab = !!abertos.passos;
    return '<div><h2>Vivo em segundo plano</h2>' +
      (p.hora ? '<div class="p-topo"><b class="p-hora' + (p.hora.length > 5 ? ' longa' : '') + '">' + p.hora + '</b><span class="cinza">há ' + p.ha + '</span></div>'
        : '<p class="cinza" style="margin-top:6px">Nenhum pulso ainda. Ligue o widget e a automação.</p>') + '</div>' +
      '<div>' + ecg(p.riscos) + '</div>' +
      '<div class="origens">' + origem('w', 'Widget', p.w) + origem('a', 'Atalhos', p.a) + '</div>' +
      '<button type="button" data-l="passos" aria-expanded="' + ab + '">' + (ab ? 'Fechar passo a passo' : 'Como ligar') + '</button>' +
      (ab ? '<div class="passos"><h2>Widget</h2><ol><li>Segure a tela inicial e adicione o Scriptable no tamanho pequeno.</li>' +
        '<li>Segure o widget, Editar Widget, e em Script escolha Trade Test.</li></ol>' +
        '<h2>Automação</h2><ol><li>No app Atalhos: Automação, +, Hora do Dia.</li>' +
        '<li>Escolha o horário, Diariamente e Executar Imediatamente.</li>' +
        '<li>Adicione a ação Run Script, do Scriptable, com o script Trade Test.</li>' +
        '<li>Em Parameter escreva <b>pulso</b>. Deixe Run In App (Executar no app) desligado.</li></ol>' +
        '<p>Cada automação roda uma vez por dia, no horário dela. Para testar de 15 em 15 min, crie uma para cada horário. Quatro seguidas já bastam.</p></div>' : '') +
      voto('pulso');
  }

  function tLembrete() {
    var l = S.lembrete;
    return '<h2>Lembrete de trade ad</h2>' +
      (l ? '<div><span class="mini">Próximo às</span><b class="prox">' + l.proximo + '</b><span class="mini">' +
        (l.faltam === 1 ? 'Falta 1' : 'Faltam ' + l.faltam) + ', até ' + l.fim + '</span></div>'
        : '<p class="mini">Avisa a cada 15 min. O toque abre os Trade Ads.</p>') +
      '<div class="hs"><button type="button" data-a="lembrar" data-h="2" aria-label="Lembrar por 2 horas">2 h</button>' +
      '<button type="button" data-a="lembrar" data-h="4" aria-label="Lembrar por 4 horas">4 h</button></div>' +
      (l ? '<button type="button" data-a="cancelar">Cancelar</button>' : '') +
      voto('lembrete');
  }

  function tBotoes() {
    return '<h2>Aviso com botões</h2><button type="button" data-a="avisar">Mandar em 10 s</button>' +
      '<p class="mini">Segure o aviso para ver os botões.</p>' + voto('botoes');
  }

  function tContador() {
    var s = '';
    for (var k = 0; k < S.maximo; k++) s += '<i' + (k < S.abertas ? ' class="on"' : '') + '></i>';
    return '<h2>Abertas hoje pelo TT</h2><b>' + S.abertas + '</b><div class="pontos" aria-hidden="true">' + s + '</div>' +
      '<p class="mini">' + S.maximo + ' por dia é o limite que a comunidade cita, sem confirmação. O TT não sabe se você enviou.</p>';
  }

  function item(i) {
    var nota = i.falta ? '<small>você não tem livre</small>' : i.alvo ? '<small class="al">seu alvo</small>' : '';
    return '<div class="it' + (i.falta ? ' falta' : '') + '"><div class="ft">' +
      (i.foto ? '<img src="' + e(i.foto) + '" alt="">' : e(i.nome.charAt(0))) + '</div><div><span>' + e(i.nome) + '</span><small>' +
      (i.rap ? 'RAP ' : '') + num(i.valor) + '</small>' + nota + (i.projected ? '<small class="pj">projected</small>' : '') + '</div></div>';
  }

  function vazio(titulo, texto, botoes) {
    return '<div class="vazio"><b>' + titulo + '</b><p class="cinza">' + texto + '</p></div>' + botoes;
  }

  function tFila() {
    var f = S.fila;
    var reler = '<button type="button" data-a="reler">Reler dados</button>';
    var h = '<div class="f-topo"><h2>Fila turbo</h2>' + (f.estado === 'ok' ? '<span class="cinza">' + f.total + (f.total === 1 ? ' pessoa' : ' pessoas') + '</span>' : '') + '</div>';
    if (f.estado === 'tudo') h += vazio('Abra o Trade Helper primeiro', 'O TT usa os itens e anúncios que ele guarda. Depois volte e releia.', reler);
    else if (f.estado === 'anuncios' || f.estado === 'velhos') h += vazio('Sem anúncios recentes', 'Abra a aba Anúncios no Trade Helper. Depois volte e releia.', reler);
    else if (f.estado === 'nada') h += vazio('Ninguém pede item seu agora', 'Atualize os Anúncios no Trade Helper e releia.', reler);
    else if (f.estado === 'zerada') {
      h += vazio('Fila zerada', 'Você passou por todo mundo.', '<div class="dupla">' + reler +
        (f.pulados ? '<button type="button" data-a="pulados">Trazer pulados</button>' : '') + '</div>');
    } else {
      var p = f.pessoa;
      var u = ' data-u="' + p.u + '"';
      var cheio = S.abertas >= S.maximo;
      h += '<div><div class="quem">' + e(p.nome) + '</div><div class="sub"><span class="cinza">anúncio há ' + p.idade + '</span>' +
        (p.tenho === p.de ? '<span class="tudo">Você tem tudo</span>' : '<span class="parte">Você tem ' + p.tenho + ' de ' + p.de + '</span>') + '</div></div>' +
        '<div class="lados"><div class="lado"><h3>Pede<b>' + num(p.totalPede) + '</b></h3>' + p.pede.map(item).join('') +
        (p.tags.length ? '<small class="cinza">ou ' + e(p.tags.join(', ')) + '</small>' : '') + '</div>' +
        '<div class="lado"><h3>Dá<b>' + num(p.totalDa) + '</b></h3>' + p.da.map(item).join('') +
        (p.robux ? '<div class="it"><div class="ft">R$</div><div><span>Robux</span><small>' + num(p.robux) + '</small></div></div>' : '') + '</div></div>' +
        '<div class="modo" role="group" aria-label="Onde abrir"><button type="button" data-a="modo" data-m="safari" aria-pressed="' + (S.modo === 'safari') + '"' + (S.modo === 'safari' ? ' class="on"' : '') + '>No Safari</button>' +
        '<button type="button" data-a="modo" data-m="dentro" aria-pressed="' + (S.modo === 'dentro') + '"' + (S.modo === 'dentro' ? ' class="on"' : '') + '>Dentro do TT</button></div>' +
        '<button type="button" class="abrir" data-a="abrir"' + u + (cheio ? ' disabled' : '') + '>' + (cheio ? 'Chega por hoje' : 'Abrir trade') + '</button>' +
        '<div class="dupla"><button type="button" data-a="pular"' + u + '>Pular</button><button type="button" data-a="nunca"' + u + '>Nunca mais</button></div>' +
        '<div class="dupla">' + reler + '</div>';
    }
    if (S.nunca.length) {
      var ab = !!abertos.nunca;
      h += '<button type="button" data-l="nunca" aria-expanded="' + ab + '">' + (ab ? 'Fechar lista' : 'Lista do nunca mais (' + S.nunca.length + ')') + '</button>' +
        (ab ? '<ul class="nunca">' + S.nunca.map(function (x) {
          return '<li><span>' + e(x.nome) + '</span><button type="button" data-a="desfazer" data-u="' + e(x.u) + '">Desfazer</button></li>';
        }).join('') + '</ul>' : '');
    }
    return h + voto(S.modo, S.modo === 'dentro' ? 'Abrir dentro do TT funcionou?' : 'Abrir no Safari funcionou?');
  }

  function tRelatorio() {
    var n = Object.keys(S.votos).length;
    return '<div class="f-topo"><h2>Relatório</h2><span class="mini">' + n + ' de ' + S.testes + ' testes respondidos</span></div>' +
      '<button type="button" data-a="copiar">Copiar relatório</button>';
  }

  // Só troca a parte que mudou; a rolagem fica onde ele deixou.
  var feito = {};
  function por(id, h) {
    if (feito[id] === h) return;
    feito[id] = h;
    $(id).innerHTML = h;
  }
  function desenhar() {
    por('pulso', tPulso());
    por('lembrete', tLembrete());
    por('botoes', tBotoes());
    por('contador', tContador());
    por('fila', tFila());
    por('relatorio', tRelatorio());
  }
  function toast(txt) {
    var t = $('toast');
    t.textContent = txt;
    t.classList.add('on');
    clearTimeout(tempoToast);
    tempoToast = setTimeout(function () { t.classList.remove('on'); }, 3200);
  }

  window.receber = function (novo) {
    S = novo;
    ocupado = 0;
    desenhar();
    if (S.aviso) toast(S.aviso);
    return 1;
  };
  window.addEventListener('error', function (ev) {
    if (ev.message) pedir('erro', { msg: ev.message + ' linha ' + ev.lineno });
  });

  document.addEventListener('click', function (ev) {
    var b = ev.target.closest ? ev.target.closest('button') : null;
    if (!b || b.disabled) return;
    var local = b.getAttribute('data-l');
    if (local) {
      abertos[local] = !abertos[local];
      desenhar();
      return;
    }
    var acao = b.getAttribute('data-a');
    // Um pedido por vez; se a resposta não vier em 5 s, libera.
    if (!acao || Date.now() - ocupado < 5000) return;
    ocupado = Date.now();
    var d = {};
    ['id', 'r', 'h', 'm', 'u'].forEach(function (k) {
      var v = b.getAttribute('data-' + k);
      if (v !== null) d[k] = v;
    });
    pedir(acao, d);
  });
  // Voltou do Safari ou da tela bloqueada: pulsos e lembretes podem ter mudado.
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'visible') pedir('atualizar');
  });

  desenhar();
  if (S.aviso) toast(S.aviso);
}

function html(estado) {
  return '<!doctype html><html lang="pt-BR"><head><meta charset="utf-8">' +
    '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"><title>Trade Test</title><style>' + CSS + '</style></head><body>' +
    '<h1>Trade Test</h1><main class="mosaico">' +
    '<section class="t larga escura" id="pulso"></section>' +
    '<section class="t cor lemb" id="lembrete"></section>' +
    '<section class="t cor bot" id="botoes"></section>' +
    '<section class="t cor cont" id="contador"></section>' +
    '<section class="t larga escura" id="fila"></section>' +
    '<section class="t larga cor rel" id="relatorio"></section>' +
    '</main><div class="toast" id="toast" role="status" aria-live="polite"></div>' +
    '<script>(' + pagina.toString() + ')(' + serializar(PONTE) + ',' + serializar(estado) + ');</script></body></html>';
}

async function executar(ctx) {
  DIR = ctx.dir;
  if (ctx.origem) pulsar(ctx.origem);
  else await abrirTela(ctx);
}

module.exports = { executar };
