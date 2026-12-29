// Trade Test (TT): laboratório separado do Trade Helper. Carregado por tt/colar.js.
// Só lê os arquivos do Trade Helper; tudo que grava fica em Library/trade-test/.
// Não envia trade, não posta anúncio e não usa login, cookie, senha nem token.

const PONTE = 'https://trade-test.invalid/';
const URL_ANUNCIOS = 'https://www.rolimons.com/tradeads';
const MIN = 60000;
const HORA = 60 * MIN;
const DIA = 24 * HORA;
const PULSO_MIN = 15;
const PULSOS_MAX = 300; // por origem
const LEMBRETE_MIN = 15;
const PREF_LEMBRETE = 'tt-lembrete-';
// O iOS guarda 64 avisos pendentes no Scriptable inteiro; sobra folga para o Trade Helper.
const PENDENTES_MAX = 60;
const ENVIADAS_MAX = 100; // em 24 h: limite que a comunidade cita, sem confirmação
const FILA_MAX = 100;
const LADO_MAX = 4;
const HOLD_ROBLOX_H = 6; // idade máxima do inventário do Roblox para valer o "em hold"
const IDADES = [30, 60, 120, 360]; // minutos
const DIAS = [1, 3, 7];
const TESTES = {
  pulso: 'Segundo plano',
  lembrete: 'Lembrete de 15 em 15 min',
  botoes: 'Aviso com botões',
  bloqueado: 'Aviso com o iPhone bloqueado',
  abrett: 'Toque no aviso abre o TT',
  abresafari: 'Toque no aviso abre o Safari',
  safari: 'Abrir trade pelo Safari',
  dentro: 'Abrir trade dentro do TT',
};
const MOTIVOS = {
  nunca: 'na lista do nunca mais',
  aberto: 'você abriu há pouco',
  velho: 'anúncio velho',
  parte: 'oferece só parte do que você quer',
  lado: 'combina só de um lado',
  cheia: 'passou de ' + FILA_MAX + ' na fila',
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
const lista = (x) => (Array.isArray(x) ? x : []);
const doisDig = (n) => String(n).padStart(2, '0');
function hora(ms) {
  const d = new Date(ms);
  return doisDig(d.getHours()) + ':' + doisDig(d.getMinutes());
}
function diaHora(ms) {
  const d = new Date(ms);
  return doisDig(d.getDate()) + '/' + doisDig(d.getMonth() + 1) + ' ' + hora(ms);
}
const horaCurta = (ms) => (new Date(ms).toDateString() === new Date().toDateString() ? hora(ms) : diaHora(ms));
function duracao(ms) {
  if (ms < MIN) return Math.max(0, Math.round(ms / 1000)) + ' s';
  const m = Math.round(ms / MIN);
  if (m < 60) return m + ' min';
  return Math.floor(m / 60) + ' h' + (m % 60 ? ' ' + doisDig(m % 60) : '');
}
const haQuanto = (ms) => duracao(Math.max(Date.now() - ms, 0));
const fmtNum = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');

// ---------- 1. Pulso ----------
// Cada pulso: [ms, 'w' (widget) ou 'a' (Atalhos), 1 se rodou com o app aberto].
const lerPulsos = () => lista(ler('pulsos')).filter((p) => Array.isArray(p) && p[0] > 0);

function registrarPulso(origem) {
  const o = origem === 'widget' ? 'w' : 'a';
  const todos = lerPulsos();
  todos.push([Date.now(), o, config.runsInApp ? 1 : 0]);
  const daOrigem = todos.filter((p) => p[1] === o).slice(-PULSOS_MAX);
  const nova = todos.filter((p) => p[1] !== o).concat(daOrigem).sort((x, y) => x[0] - y[0]);
  gravar('pulsos', nova);
  return nova;
}

function resumoPulsos(pulsos, o) {
  const t = pulsos.filter((p) => p[1] === o).map((p) => p[0]);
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

const enderecoTT = (fim) => 'scriptable:///run/' + encodeURIComponent(Script.name()) + (fim || '');

function montarWidget(pulsos) {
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
  const n = pulsos.filter((p) => p[1] === 'w' && p[0] > agora - DIA).length;
  texto(n + ' em 24 h', Font.boldRoundedSystemFont(13), '#b8a6ff');
  return w;
}

// Sem rede e sem tela.
function pulsar(origem) {
  let pulsos = [];
  try {
    pulsos = registrarPulso(origem);
  } catch (e) {
    anotarErro('pulso ' + origem, e);
    pulsos = lerPulsos();
  }
  if (origem === 'widget') Script.setWidget(montarWidget(pulsos));
  else Script.setShortcutOutput('Pulso ' + hora(Date.now()));
}

// ---------- Estado do TT ----------
function lerEstado() {
  const d = objeto(ler('estado'));
  const f = objeto(d.filtros);
  const r = objeto(d.rodada);
  return {
    votos: objeto(d.votos), // teste -> { r: 'sim' | 'nao', t }
    vistos: objeto(d.vistos), // userId -> { t }: trade aberta pelo TT
    nunca: objeto(d.nunca), // userId -> { n: nome, t }
    enviadas: lista(d.enviadas).filter((t) => t > 0), // ms de cada "Sim" em "Mandou?"
    modo: d.modo === 'dentro' ? 'dentro' : 'safari',
    lembrete: d.lembrete && d.lembrete.ini > 0 ? d.lembrete : null, // { ini, n }
    dou: lista(d.dou).map(String).slice(0, LADO_MAX),
    quero: lista(d.quero).map(String).slice(0, LADO_MAX),
    filtros: {
      idade: IDADES.indexOf(f.idade) >= 0 ? f.idade : 120,
      dias: DIAS.indexOf(f.dias) >= 0 ? f.dias : 3,
      ambos: !!f.ambos,
    },
    // { ini, dou, quero, lista, pos, espera, sim, nao, pulou, nunca }: onde ele parou.
    rodada: Array.isArray(r.lista) && r.lista.length ? r : null,
    tempo: d.tempo || null, // { leve, pesada, kb, t }
    peloAviso: Number(d.peloAviso) || 0, // última abertura pelo toque no aviso
  };
}
const salvar = (est) => gravar('estado', est);

function enviadas24h(est) {
  return est.enviadas.filter((t) => Date.now() - t < DIA).length;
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
  salvar(est);
  return n < quer ? 'Só couberam ' + n + ' avisos' : n + ' avisos agendados';
}

async function cancelarLembretes(est) {
  const meus = (await idsPendentes()).filter(ehLembrete);
  if (meus.length) await Notification.removePending(meus);
  est.lembrete = null;
  salvar(est);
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

// Avisos de teste (k = o teste de TESTES que cada um responde). Devolve o texto do toast.
async function mandarAviso(k) {
  const id = 'tt-' + k;
  const ids = (await idsPendentes()).filter((x) => x !== id);
  if (ids.length >= PENDENTES_MAX) throw new Error('a fila de avisos do iPhone está cheia');
  let n;
  let segundos = 10;
  if (k === 'botoes') {
    n = novoAviso(id, 'Teste dos botões', 'Segure este aviso. Aparecem 2 botões?');
    n.addAction('Abrir Trade Ads', URL_ANUNCIOS, false);
    n.addAction('Abrir o Trade Test', enderecoTT('?de=aviso'), false);
  } else if (k === 'bloqueado') {
    n = novoAviso(id, 'Teste com o iPhone bloqueado', 'Era para chegar às ' + hora(Date.now() + MIN) + '. Chegou na hora?');
    segundos = 60;
  } else if (k === 'abrett') {
    n = novoAviso(id, 'Toque aqui: abre o TT', 'Deve abrir o Trade Test.');
    n.openURL = enderecoTT('?de=aviso');
  } else {
    n = novoAviso(id, 'Toque aqui: abre o Safari', 'Deve abrir os Trade Ads no Safari.');
  }
  n.setTriggerDate(new Date(Date.now() + segundos * 1000));
  await n.schedule();
  return segundos === 60 ? 'Chega em 1 min. Bloqueie a tela agora.' : 'Chega em 10 s';
}

// ---------- Tempo de montar uma tela leve e uma pesada ----------
// Numa WebView que não aparece. Três vezes cada, uma por vez, no máximo 8 s cada.
async function medirTelas() {
  const topo = '<!doctype html><html><head><meta charset="utf-8"><style>body{background:#000;color:#fff;font:15px sans-serif}.c{display:flex;gap:8px;margin:8px;padding:12px;border-radius:16px;background:#1c1c20;box-shadow:0 2px 8px #000}</style></head><body>';
  const cartoes = [];
  for (let k = 1; k <= 1500; k++) {
    cartoes.push('<div class="c"><svg width="44" height="44"><circle cx="22" cy="22" r="20" fill="#7ee0ae"/></svg><div><b>Item de teste número ' + k + '</b><p>Value ' + k * 137 + ', RAP ' + k * 129 + '</p><button type="button">Abrir</button></div></div>');
  }
  const pesada = topo + cartoes.join('') + '</body></html>';
  const medir = async (texto) => {
    const wv = new WebView();
    const t = [];
    for (let k = 0; k < 3; k++) {
      const ini = Date.now();
      const ok = await Promise.race([Promise.resolve(wv.loadHTML(texto)).then(() => true), esperar(8000)]);
      if (!ok) return null;
      t.push(Date.now() - ini);
    }
    return t.sort((x, y) => x - y)[1];
  };
  const leve = await medir(topo + '<p>Leve</p></body></html>');
  return { leve, pesada: await medir(pesada), kb: Math.round(pesada.length / 1024), t: Date.now() };
}

// ---------- 4. Mass Send (somente leitura dos dados do Trade Helper) ----------
let TH = { falta: 'tudo', eu: 0, meus: {}, catalogo: {}, anuncios: [], alvos: [], fotos: {} };
let PLANO = null; // o ensaio que está na tela; "Começar" usa exatamente ele

function lerTradeHelper() {
  const r = { falta: 'tudo', eu: 0, meus: {}, catalogo: {}, anuncios: [], alvos: [], fotos: {} };
  const dir = fm.joinPath(fm.joinPath(fm.libraryDirectory(), 'trade-helper'), 'dados');
  if (!fm.fileExists(dir)) return r;
  r.eu = Number(objeto(lerArquivo(dir, 'ajustes')).userId) || 0;
  r.catalogo = objeto(objeto(objeto(lerArquivo(dir, 'cache_catalogo')).dados).items);
  r.fotos = objeto(lerArquivo(dir, 'miniaturas'));
  if (!r.eu || !Object.keys(r.catalogo).length) return r;

  // Cópias livres (fora do hold) de cada item meu: { assetId: quantidade }.
  const rolimons = objeto(objeto(lerArquivo(dir, 'cache_jogador_' + r.eu)).dados);
  const salvoRoblox = objeto(lerArquivo(dir, 'cache_inventario_' + r.eu));
  const itensRoblox = lista(objeto(salvoRoblox.dados).itens);
  if (rolimons.assets) {
    const presos = {};
    for (const u of lista(rolimons.holds)) presos[String(u)] = 1;
    if (Date.now() - Number(salvoRoblox.salvoEm) <= HOLD_ROBLOX_H * HORA) {
      for (const x of itensRoblox) if (x && x.isOnHold) presos[String(x.userAssetId)] = 1;
    }
    for (const id of Object.keys(rolimons.assets)) {
      const livres = lista(rolimons.assets[id]).filter((u) => !presos[String(u)]).length;
      if (livres) r.meus[id] = livres;
    }
  } else {
    if (!itensRoblox.length) return r;
    for (const x of itensRoblox) if (x && x.assetId && !x.isOnHold) r.meus[x.assetId] = (r.meus[x.assetId] || 0) + 1;
  }
  // Desmarcados em "Meus itens" no Trade Helper: ele não quer trocar.
  for (const id of lista(objeto(lerArquivo(dir, 'meusitens'))[String(r.eu)])) delete r.meus[String(id)];

  r.alvos = lista(objeto(lerArquivo(dir, 'alvos')).ids).map(String);
  r.anuncios = lista(objeto(lerArquivo(dir, 'anuncios')).lista);
  r.falta = r.anuncios.length ? null : 'anuncios';
  return r;
}

function relerTradeHelper(est) {
  try {
    TH = lerTradeHelper();
  } catch (e) {
    anotarErro('ler Trade Helper', e);
  }
  PLANO = null;
  if (TH.falta === 'tudo') return;
  // Item escolhido que saiu do inventário ou entrou em hold: sai do lado "Você dá".
  const usados = {};
  est.dou = est.dou.filter((id) => {
    usados[id] = (usados[id] || 0) + 1;
    return usados[id] <= (TH.meus[id] || 0);
  });
}

function descreverItem(id) {
  // [nome, sigla, rap, value, default_value, demanda, tendência, projected, hyped, rare]
  const l = lista(TH.catalogo[id]);
  const rap = Math.max(Number(l[2]) || 0, 0);
  const value = Number(l[3]) > 0 ? Number(l[3]) : null;
  const f = String(objeto(TH.fotos[id]).url);
  return {
    id: String(id),
    nome: String(l[0] || 'Item ' + id),
    value, // null = sem value no Rolimon's; aí vale o RAP
    rap,
    projected: l[7] === 1,
    foto: /^https:\/\//.test(f) ? f : null,
  };
}
const valorDe = (i) => (i.value != null ? i.value : i.rap);

function compararLados(dou, quero) {
  const lado = (ids) => {
    const itens = ids.map(descreverItem);
    return { itens, value: itens.reduce((s, i) => s + valorDe(i), 0), rap: itens.reduce((s, i) => s + i.rap, 0) };
  };
  const a = lado(dou);
  const b = lado(quero);
  return { dou: a, quero: b, pct: a.value && b.itens.length ? ((b.value - a.value) / a.value) * 100 : null };
}

// Quantos dos ids de "quer" aparecem em "tem" (contando as cópias).
function quantosTem(tem, quer) {
  const n = {};
  for (const id of tem) n[id] = (n[id] || 0) + 1;
  return quer.filter((id) => {
    if (!n[id]) return false;
    n[id]--;
    return true;
  }).length;
}

// Uma vez por pessoa. of = oferece tudo que ele quer (grupo principal); pd = pede algo que ele dá.
function montarPlano(est) {
  const agora = Date.now();
  const F = est.filtros;
  const porPessoa = {};
  const semRelacao = {};
  const melhor = (a, b) => b.of - a.of || b.ms - a.ms;
  for (const ad of TH.anuncios) {
    if (!Array.isArray(ad) || ad.length < 8 || !Array.isArray(ad[4]) || !Array.isArray(ad[6])) continue;
    const u = Number(ad[2]);
    const ms = Number(ad[1]);
    if (!(u > 0) || !(ms > 0) || u === TH.eu) continue;
    const oferece = quantosTem(ad[4], est.quero);
    const of = oferece === est.quero.length ? 1 : 0;
    const pd = quantosTem(ad[6], est.dou) > 0 ? 1 : 0;
    if (!oferece && !pd) {
      semRelacao[u] = 1;
      continue;
    }
    const visto = est.vistos[u];
    let motivo = null;
    if (est.nunca[u]) motivo = 'nunca';
    else if (visto && agora - visto.t < F.dias * DIA) motivo = 'aberto';
    else if (agora - ms > F.idade * MIN) motivo = 'velho';
    else if (!of && !pd) motivo = 'parte';
    else if (F.ambos && !(of && pd)) motivo = 'lado';
    const c = {
      u, ms, of, pd, motivo,
      nome: String(ad[3] || 'Usuário ' + u),
      da: ad[4].map(String), pede: ad[6].map(String),
      robux: Math.max(Number(ad[5]) || 0, 0),
      tags: lista(ad[7]).map(String).slice(0, 4),
    };
    const antes = porPessoa[u];
    // Quem tem um anúncio que serve entra por ele, mesmo com outro que não serve.
    if (!antes || (antes.motivo && !motivo) || (!!antes.motivo === !!motivo && (motivo ? ms > antes.ms : melhor(c, antes) < 0))) porPessoa[u] = c;
  }
  const todos = Object.keys(porPessoa).map((u) => porPessoa[u]);
  const servem = todos.filter((c) => !c.motivo).sort(melhor);
  const sobra = servem.slice(FILA_MAX);
  for (const c of sobra) c.motivo = 'cheia';
  return {
    dou: est.dou.slice(),
    quero: est.quero.slice(),
    entram: servem.slice(0, FILA_MAX),
    pulados: todos.filter((c) => c.motivo).sort((a, b) => b.ms - a.ms),
    semRelacao: Object.keys(semRelacao).filter((u) => !porPessoa[u]).length,
  };
}

const semAcento = (s) => String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
function buscarItens(texto) {
  const q = semAcento(texto).trim();
  if (q.length < 2) return [];
  const achados = [];
  for (const id of Object.keys(TH.catalogo)) {
    const l = TH.catalogo[id];
    if (!Array.isArray(l)) continue;
    const nome = semAcento(l[0]);
    const nota = l[1] && semAcento(l[1]) === q ? 0 : nome.indexOf(q) === 0 ? 1 : nome.indexOf(q) > 0 ? 2 : -1;
    if (nota >= 0) achados.push({ id, nota, valor: Number(l[3]) > 0 ? Number(l[3]) : Number(l[2]) || 0 });
  }
  achados.sort((a, b) => a.nota - b.nota || b.valor - a.valor);
  return achados.slice(0, 30).map((x) => descreverItem(x.id));
}

function textoPct(pct) {
  if (pct === null) return '';
  const s = Math.abs(pct).toFixed(1).replace('.', ',') + '%';
  return pct > 0.049 ? '+' + s : pct < -0.049 ? '-' + s : '0%';
}

function resumoTrade(r, nome) {
  const c = compararLados(r.dou, r.quero);
  const linhas = (l) => l.itens.map((i) => '- ' + i.nome + ' (' + (i.value != null ? 'value ' : 'RAP ') + fmtNum(valorDe(i)) + ')').join('\n');
  return 'Trade com ' + nome + '\nDou, value ' + fmtNum(c.dou.value) + ':\n' + linhas(c.dou) +
    '\nRecebo, value ' + fmtNum(c.quero.value) + ':\n' + linhas(c.quero) + '\nDiferença para mim: ' + textoPct(c.pct);
}

// ---------- Tela ----------
const serializar = (x) => JSON.stringify(x === undefined ? null : x)
  .replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');

function estadoEnsaio() {
  if (!PLANO) return null;
  return {
    n: PLANO.entram.length,
    oferecem: PLANO.entram.filter((c) => c.of).length,
    entram: PLANO.entram.map((c) => ({ nome: c.nome, idade: haQuanto(c.ms), of: c.of, pd: c.pd })),
    nPulados: PLANO.pulados.length,
    pulados: PLANO.pulados.slice(0, 100).map((c) => ({ nome: c.nome, motivo: MOTIVOS[c.motivo] })),
    semRelacao: PLANO.semRelacao,
  };
}

function estadoRodada(est) {
  const r = est.rodada;
  if (!r) return null;
  const s = { pos: r.pos, total: r.lista.length, espera: !!r.espera, sim: r.sim, nao: r.nao, pulou: r.pulou, nunca: r.nunca };
  const c = r.lista[r.pos];
  if (!c) return s;
  s.trade = compararLados(r.dou, r.quero);
  s.semItem = TH.falta !== 'tudo' && r.dou.some((id) => !TH.meus[id]);
  s.pessoa = {
    u: c.u, nome: c.nome, idade: haQuanto(c.ms), of: c.of, pd: c.pd, robux: c.robux, tags: c.tags,
    da: c.da.map((id) => Object.assign(descreverItem(id), { bate: r.quero.indexOf(id) >= 0 })),
    pede: c.pede.map((id) => Object.assign(descreverItem(id), { bate: r.dou.indexOf(id) >= 0 })),
  };
  return s;
}

async function montarEstado(est, aviso, ir) {
  const agora = Date.now();
  const pulsos = lerPulsos();
  const ult = pulsos.length ? pulsos[pulsos.length - 1][0] : 0;
  const votos = {};
  for (const id of Object.keys(TESTES)) if (est.votos[id]) votos[id] = est.votos[id].r;
  return {
    aviso: aviso || null,
    ir: ir || null,
    pulso: {
      hora: ult ? horaCurta(ult) : null,
      ha: ult ? haQuanto(ult) : null,
      // Posição de 0 (24 h atrás) a 1 (agora).
      riscos: pulsos.filter((p) => p[0] > agora - DIA && p[0] <= agora).map((p) => [1 - (agora - p[0]) / DIA, p[1]]),
      w: resumoPulsos(pulsos, 'w'),
      a: resumoPulsos(pulsos, 'a'),
    },
    lembrete: await verLembretes(est),
    votos,
    testes: Object.keys(TESTES).length,
    modo: est.modo,
    enviadas: enviadas24h(est),
    maximo: ENVIADAS_MAX,
    ladoMax: LADO_MAX,
    tempo: est.tempo,
    peloAviso: est.peloAviso ? horaCurta(est.peloAviso) : null,
    falta: TH.falta,
    inv: Object.keys(TH.meus).map((id) => Object.assign(descreverItem(id), { livres: TH.meus[id] })).sort((a, b) => valorDe(b) - valorDe(a)),
    alvos: TH.alvos.map(descreverItem),
    trade: compararLados(est.dou, est.quero),
    filtros: est.filtros,
    idades: IDADES,
    dias: DIAS,
    ensaio: estadoEnsaio(),
    rodada: estadoRodada(est),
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
  L.push('Última abertura do TT pelo toque no aviso: ' + (est.peloAviso ? diaHora(est.peloAviso) : 'nenhuma'));
  const t = est.tempo;
  const ms = (x) => (x === null ? 'não respondeu em 8 s' : x + ' ms');
  L.push('Montar tela: ' + (t ? 'leve ' + ms(t.leve) + ', pesada (' + t.kb + ' KB) ' + ms(t.pesada) : 'não medido'));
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
  const r = est.rodada;
  L.push('Mass Send: ' + (r ? r.pos + ' de ' + r.lista.length + ' na fila, ' + r.sim + ' enviadas, ' + r.nao + ' não enviadas, ' + r.pulou + ' puladas' : 'sem fila') +
    '; "Sim" em 24 h: ' + enviadas24h(est) + '; nunca mais: ' + Object.keys(est.nunca).length +
    '; dados do Trade Helper: ' + (TH.falta ? 'falta ' + TH.falta : 'ok, ' + TH.anuncios.length + ' anúncios'));
  const erros = lista(ler('erros'));
  if (erros.length) {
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

// Faz o que a página pediu. Devolve { aviso, ir (tela), abrir (userId da trade) }.
async function atender(p, est, ctx) {
  const agora = Date.now();
  const R = est.rodada;
  const c = R ? R.lista[R.pos] : null;
  // Toque repetido chega com quem já saiu do cartão: não faz nada.
  const daVez = !!c && String(c.u) === p.u;
  const seguir = (campo) => {
    R[campo]++;
    R.pos++;
    R.espera = false;
    salvar(est);
    return {};
  };
  switch (p.acao) {
    case 'voto':
      if (!TESTES[p.id]) return {};
      if (est.votos[p.id] && est.votos[p.id].r === p.r) delete est.votos[p.id];
      else est.votos[p.id] = { r: p.r === 'sim' ? 'sim' : 'nao', t: agora };
      salvar(est);
      return {};
    case 'lembrar':
      return { aviso: await agendarLembretes(est, p.h === '4' ? 4 : 2) };
    case 'cancelar':
      await cancelarLembretes(est);
      return { aviso: 'Lembretes cancelados' };
    case 'avisar':
      return { aviso: await mandarAviso(p.k) };
    case 'medir':
      est.tempo = await medirTelas();
      salvar(est);
      return { aviso: 'Medido' };
    case 'modo':
      est.modo = p.m === 'dentro' ? 'dentro' : 'safari';
      salvar(est);
      return {};

    // Montar
    case 'por': {
      const lado = p.lado === 'dou' ? 'dou' : 'quero';
      if (est[lado].length >= LADO_MAX) return { aviso: 'Já tem ' + LADO_MAX + ' itens' };
      if (!TH.catalogo[p.id] && !TH.meus[p.id]) return {};
      if (lado === 'dou' && est.dou.filter((id) => id === p.id).length >= (TH.meus[p.id] || 0)) return { aviso: 'Sem outra cópia livre' };
      est[lado].push(p.id);
      PLANO = null;
      salvar(est);
      return {};
    }
    case 'tirar': {
      const l = p.lado === 'dou' ? est.dou : est.quero;
      const k = l.indexOf(p.id);
      if (k < 0) return {};
      l.splice(k, 1);
      PLANO = null;
      salvar(est);
      return {};
    }
    case 'filtro':
      if (p.k === 'ambos') est.filtros.ambos = !est.filtros.ambos;
      if (p.k === 'idade' && IDADES.indexOf(Number(p.v)) >= 0) est.filtros.idade = Number(p.v);
      if (p.k === 'dias' && DIAS.indexOf(Number(p.v)) >= 0) est.filtros.dias = Number(p.v);
      PLANO = null;
      salvar(est);
      return {};
    case 'reler':
      relerTradeHelper(est);
      return { aviso: 'Dados relidos' };

    // Ensaio
    case 'ensaiar': {
      const antes = est.dou.length;
      relerTradeHelper(est); // anúncios e inventário mais novos que houver no iPhone
      if (est.dou.length < antes) return { aviso: 'Um item seu não está mais livre' };
      if (!est.dou.length || !est.quero.length) return { aviso: 'Escolha os dois lados' };
      PLANO = montarPlano(est);
      return { ir: 'ensaio' };
    }
    case 'comecar':
      if (!PLANO || !PLANO.entram.length) return {};
      est.rodada = {
        ini: agora, dou: PLANO.dou, quero: PLANO.quero, pos: 0, espera: false, sim: 0, nao: 0, pulou: 0, nunca: 0,
        lista: PLANO.entram.map((x) => ({ u: x.u, ms: x.ms, of: x.of, pd: x.pd, nome: x.nome, da: x.da, pede: x.pede, robux: x.robux, tags: x.tags })),
      };
      PLANO = null;
      salvar(est);
      return { ir: 'rodar' };

    // Rodar
    case 'abrir':
      if (!daVez) return {};
      if (enviadas24h(est) >= ENVIADAS_MAX) return { aviso: 'Chegou em ' + ENVIADAS_MAX + ' nas últimas 24 h' };
      for (const u of Object.keys(est.vistos)) if (!(agora - est.vistos[u].t < DIAS[DIAS.length - 1] * DIA)) delete est.vistos[u];
      est.vistos[c.u] = { t: agora };
      R.espera = true;
      salvar(est); // antes de abrir: o iOS pode suspender o Scriptable depois
      return { abrir: c.u };
    case 'mandou':
      if (!daVez || !R.espera) return {};
      if (p.r !== 'sim') return seguir('nao');
      est.enviadas = est.enviadas.filter((t) => agora - t < DIA).concat([agora]);
      return seguir('sim');
    case 'pular':
      return daVez && !R.espera ? seguir('pulou') : {};
    case 'nunca':
      if (!daVez || R.espera) return {};
      est.nunca[c.u] = { n: c.nome, t: agora };
      seguir('nunca');
      return { aviso: c.nome + ' não aparece mais' };
    case 'desfazer':
      if (!est.nunca[p.u]) return {};
      delete est.nunca[p.u];
      PLANO = null;
      salvar(est);
      return { aviso: 'Pode voltar na próxima fila' };
    case 'resumo':
      if (!c) return {};
      Pasteboard.copyString(resumoTrade(R, c.nome));
      return { aviso: 'Resumo copiado' };
    case 'encerrar':
      est.rodada = null;
      salvar(est);
      return { ir: 'montar' };

    case 'copiar':
      Pasteboard.copyString(await textoRelatorio(est, ctx));
      return { aviso: 'Copiado. Cole no chat.' };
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
  try {
    if (objeto(args.queryParameters).de === 'aviso') {
      est.peloAviso = Date.now();
      salvar(est);
    }
  } catch (e) {
    anotarErro('abertura', e);
  }
  relerTradeHelper(est);
  const inicial = await montarEstado(est, ctx.aviso);
  const wv = new WebView();
  let fechada = false;
  let mostrada = false;
  let fila = Promise.resolve();
  let ultimo = '';
  let errosPagina = 0;

  async function rodarNaPagina(funcao, dados) {
    if (fechada || !mostrada) return; // nada de evaluateJavaScript antes do present
    const js = 'window.' + funcao + ' ? window.' + funcao + '(' + serializar(dados) + ') : 0';
    await Promise.race([Promise.resolve(wv.evaluateJavaScript(js, false)).catch(() => null), esperar(2000)]);
  }

  async function responder(p) {
    // Erro da página não tem resposta: redesenhar poderia dar o mesmo erro sem parar.
    if (p.acao === 'erro') {
      if (++errosPagina <= 5) anotarErro('página', p.msg || '?');
      return;
    }
    if (p.acao === 'buscar') {
      await rodarNaPagina('receberBusca', { q: p.q || '', itens: buscarItens(p.q || '') });
      return;
    }
    let r;
    try {
      r = await atender(p, est, ctx);
    } catch (e) {
      anotarErro(p.acao, e);
      r = { aviso: 'Não deu: ' + ((e && e.message) || e) };
    }
    await rodarNaPagina('receber', await montarEstado(est, r.aviso, r.ir));
    if (r.abrir) abrirTrade(r.abrir, est.modo);
  }

  wv.shouldAllowRequest = (req) => {
    const url = (req && req.url) || '';
    if (url.indexOf(PONTE) !== 0) return true;
    const p = lerPedido(url);
    if (p.t === ultimo) return false; // o mesmo pedido duas vezes
    ultimo = p.t;
    fila = fila.then(() => responder(p)).catch((e) => anotarErro('tela', e));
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
body{margin:0;overflow:hidden;color:var(--luz);font:600 15px/1.35 ui-rounded,"SF Pro Rounded",-apple-system,system-ui,sans-serif;font-variant-numeric:tabular-nums}
/* Cada tela rola sozinha; escondida com visibility, guarda onde ele parou. */
.tela{position:fixed;top:0;left:0;right:0;bottom:0;overflow-x:hidden;overflow-y:auto;visibility:hidden;background:var(--preto);
  padding:max(18px,env(safe-area-inset-top)) max(12px,env(safe-area-inset-right)) calc(28px + env(safe-area-inset-bottom)) max(12px,env(safe-area-inset-left))}
.tela.on{visibility:visible}
.dentro{max-width:560px;margin:0 auto}
.coluna{display:flex;flex-direction:column;gap:12px}
h1,h2,h3,p,ol,ul{margin:0;padding:0}
h1{padding:4px 6px 14px;font-size:38px;font-weight:900;line-height:1;letter-spacing:-.03em}
h2{font-size:17px;font-weight:800;line-height:1.15}
h3{font-size:14px;font-weight:700;line-height:1.2}
button{margin:0;min-height:44px;padding:0 14px;border:0;border-radius:14px;background:var(--grafite);color:var(--luz);font:inherit;font-weight:800;touch-action:manipulation}
button:active{transform:scale(.97)}
button:focus-visible,input:focus-visible{outline:3px solid var(--luz);outline-offset:2px}
button:disabled{opacity:.45}
.mosaico{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:8px}
.t{display:flex;flex-direction:column;gap:12px;min-width:0;padding:16px;border-radius:24px}
.larga{grid-column:1/-1}
.escura{background:var(--carvao);border:1px solid var(--risco)}
.cor{color:#000}
.cor button{padding:0 8px;background:#000;color:var(--luz)}
.mini{font-size:13px;line-height:1.3}
.cinza{color:var(--cinza)}.verde{color:var(--menta)}.risco{color:var(--laranja)}
.grande{min-height:60px;border-radius:20px;background:var(--menta);color:#000;font-size:20px;font-weight:900}
.dupla{display:flex;gap:8px}
.dupla button{flex:1}
.linha{display:flex;align-items:center;justify-content:space-between;gap:10px}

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

.mass{background:var(--menta)}
.mass h2{font-size:34px;font-weight:900;line-height:1;letter-spacing:-.03em}
.mass button{min-height:56px;border-radius:18px;font-size:18px}
.lemb{grid-row:span 2;background:var(--anil)}
.lemb .hs{display:flex;flex:1;flex-direction:column;gap:8px}
.lemb .hs button{flex:1;min-height:72px;border-radius:18px;font-size:30px;font-weight:900}
.lemb .prox{display:block;font-size:34px;font-weight:900;line-height:1;letter-spacing:-.02em}
.vel{background:var(--lilas)}
.vel b{display:block;font-size:24px;font-weight:900;line-height:1.1}
.cont{gap:8px;background:var(--rosa)}
.cont b{font-size:34px;font-weight:900;line-height:1}
.pontos{display:grid;grid-template-columns:repeat(10,1fr);gap:4px}
.pontos i{aspect-ratio:1;border-radius:50%;background:rgba(0,0,0,.2)}
.pontos i.on{background:#000}
.av{display:flex;flex-direction:column;gap:8px;padding:12px;border-radius:16px;background:var(--grafite)}
.av button{background:var(--risco)}
.rel{background:var(--luz)}

.voto{display:flex;flex-direction:column;gap:6px;margin-top:auto}
.voto div{display:flex;gap:6px}
.voto button{flex:1;min-width:0;padding:0 4px;background:transparent;border:2px solid var(--risco)}
.av .voto button{background:transparent;border-color:#4a4a52}
.cor .voto button{background:transparent;border-color:rgba(0,0,0,.45);color:#000}
.voto button.on,.av .voto button.on{background:var(--luz);border-color:var(--luz);color:#000}
.cor .voto button.on{background:#000;border-color:#000;color:var(--luz)}

.cab{display:flex;align-items:center;gap:12px}
.cab h2{font-size:26px;font-weight:900;letter-spacing:-.02em}
.ft{flex:none;display:grid;place-items:center;width:44px;height:44px;border-radius:12px;background:#2b2b31;color:var(--luz);overflow:hidden;font-size:18px;font-weight:900}
.ft img{display:block;width:100%;height:100%;object-fit:contain}
.nm{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;font-size:13px;font-weight:700;line-height:1.2}
.lados{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:8px}
.lado{min-width:0;padding:12px;border-radius:20px;background:var(--carvao);border:1px solid var(--risco)}
.lado h3{color:var(--cinza)}
.tot{display:block;font-size:24px;font-weight:900;line-height:1.15;letter-spacing:-.02em}
.vagas{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:6px;margin-top:10px}
.vaga{display:flex;flex-direction:column;align-items:center;gap:4px;min-width:0;min-height:104px;padding:6px 4px;border-radius:14px;font-size:12px;text-align:center}
.vaga .ft{width:52px;height:52px}
.vaga .nm{font-size:12px;overflow-wrap:anywhere}
.vaga.mais{justify-content:center;background:transparent;border:2px dashed #4a4a52;color:var(--cinza);font-size:30px}
.dif{display:flex;align-items:baseline;justify-content:space-between;gap:12px;padding:12px 16px;border-radius:20px;background:var(--carvao);border:1px solid var(--risco)}
.dif b{font-size:28px;font-weight:900;line-height:1.1}
.seg{display:flex;gap:4px;margin-top:8px;padding:4px;border-radius:18px;background:var(--grafite)}
.seg button{flex:1;min-width:0;padding:0 4px;background:transparent;color:var(--cinza)}
.seg button.on{background:var(--luz);color:#000}
.chave{width:100%;text-align:left}
.chave.on{background:var(--luz);color:#000}
.lista{list-style:none;border-radius:18px;background:var(--grafite)}
.lista li{display:flex;align-items:center;justify-content:space-between;gap:10px;min-height:44px;padding:4px 6px 4px 14px}
.lista li>span:first-child{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.lista li>.mini{flex:none;max-width:60%;padding-right:8px;text-align:right}
.lista button{flex:none;color:var(--menta)}
input{width:100%;min-height:50px;padding:0 16px;border:2px solid var(--risco);border-radius:16px;background:var(--grafite);color:var(--luz);font:inherit;font-size:17px;-webkit-appearance:none;appearance:none}
input::placeholder{color:var(--cinza)}
.escolha{display:flex;align-items:center;gap:10px;width:100%;margin-bottom:6px;padding:6px 12px 6px 6px;border-radius:16px;text-align:left}
.escolha>span:nth-child(2){flex:1;min-width:0}
.escolha .nm{font-size:15px}
.escolha>b{font-size:24px;color:var(--menta)}
.vazio{display:flex;flex-direction:column;gap:6px;padding:10px 4px}
.vazio b{font-size:22px;font-weight:900;line-height:1.15}

#t-rodar{padding-bottom:0}
.barra{height:8px;border-radius:9px;background:var(--grafite);overflow:hidden}
.barra i{display:block;height:100%;border-radius:9px;background:var(--menta)}
.quem{font-size:34px;font-weight:900;line-height:1.05;letter-spacing:-.03em;overflow-wrap:anywhere}
.sub{display:flex;flex-wrap:wrap;gap:4px 12px;margin-top:6px;font-size:14px}
.it{display:flex;align-items:center;gap:8px;padding:5px 0}
.it>div:last-child{min-width:0}
.it small{display:block;font-size:12px;color:var(--cinza)}
.it.bate .nm{color:var(--menta)}
.it.bate .ft{box-shadow:0 0 0 2px var(--menta)}
.resumo{display:flex;flex-direction:column;gap:6px;padding:14px;border-radius:20px;background:var(--grafite)}
.pe{position:sticky;bottom:0;display:flex;flex-direction:column;gap:8px;margin:0 -4px;padding:12px 4px calc(12px + env(safe-area-inset-bottom));background:var(--preto);border-top:1px solid var(--risco)}
.pe h3{font-size:22px;font-weight:900;text-align:center}
.toast{position:fixed;left:16px;right:16px;top:calc(12px + env(safe-area-inset-top));z-index:5;max-width:420px;margin:0 auto;padding:14px 18px;border-radius:18px;background:var(--luz);color:#000;font-weight:800;text-align:center;pointer-events:none;opacity:0;transform:translateY(-12px);transition:opacity .18s,transform .18s}
.toast.on{opacity:1;transform:none}
@media (prefers-reduced-motion:reduce){.toast{transition:none}button:active{transform:none}}
`;

// Roda DENTRO da página (injetada por toString): não usa nada de fora dela.
function pagina(PONTE, S) {
  var abertos = {}; // partes que ele abriu: 'passos', 'nunca', 'encerrar'
  var tela = 'inicio';
  var lado = 'quero'; // lado que a tela de escolher preenche
  var busca = { q: '', itens: [] };
  var ocupado = 0;
  var seq = 0;
  var tempoToast = null;
  var tempoBusca = null;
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
  function cab(titulo, volta) {
    return '<div class="cab"><button type="button" data-ir="' + volta + '">Voltar</button><h2>' + titulo + '</h2></div>';
  }
  function foto(i) {
    return '<span class="ft">' + (i.foto ? '<img src="' + e(i.foto) + '" alt="">' : e(i.nome.charAt(0))) + '</span>';
  }
  function preco(i) {
    return i.value != null ? num(i.value) : 'RAP ' + num(i.rap);
  }
  function pct(p) {
    if (p === null) return '';
    var s = Math.abs(p).toFixed(1).replace('.', ',') + '%';
    return p > 0.049 ? '+' + s : p < -0.049 ? '-' + s : '0%';
  }
  function dif(p) {
    if (p === null) return '<b class="cinza">?</b><span class="cinza">Escolha os dois lados</span>';
    return '<b class="' + (p > 0.049 ? 'verde' : p < -0.049 ? 'risco' : '') + '">' + pct(p) + '</b><span class="cinza">' +
      (p > 0.049 ? 'a mais para você' : p < -0.049 ? 'você paga a mais' : 'trade igual') + '</span>';
  }
  function vazio(titulo, texto) {
    return '<div class="vazio"><b>' + titulo + '</b><p class="cinza">' + texto + '</p></div>';
  }
  var RELER = '<button type="button" data-a="reler">Reler dados do Trade Helper</button>';

  // ----- Início -----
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
      '<button type="button" data-abre="passos" aria-expanded="' + ab + '">' + (ab ? 'Fechar passo a passo' : 'Como ligar') + '</button>' +
      (ab ? '<div class="passos"><h2>Widget</h2><ol><li>Segure a tela inicial e adicione o Scriptable no tamanho pequeno.</li>' +
        '<li>Segure o widget, Editar Widget, e em Script escolha Trade Test.</li></ol>' +
        '<h2>Automação</h2><ol><li>No app Atalhos: Automação, +, Hora do Dia.</li>' +
        '<li>Escolha o horário, Diariamente e Executar Imediatamente.</li>' +
        '<li>Adicione a ação Run Script, do Scriptable, com o script Trade Test.</li>' +
        '<li>Em Parameter escreva <b>pulso</b>. Deixe Run In App (Executar no app) desligado.</li></ol>' +
        '<p>Cada automação roda uma vez por dia, no horário dela. Para testar de 15 em 15 min, crie uma para cada horário. Quatro seguidas já bastam.</p></div>' : '') +
      voto('pulso');
  }
  function tMass() {
    var r = S.rodada;
    var meio = r && r.pos < r.total;
    return '<div><h2>Mass Send</h2><p style="margin-top:6px">' + (meio ? 'Você parou em ' + (r.pos + 1) + ' de ' + r.total + '.' : 'Uma trade, várias pessoas. O último toque é seu.') + '</p></div>' +
      (r ? '<div class="dupla"><button type="button" data-ir="rodar">' + (meio ? 'Continuar' : 'Ver resultado') + '</button><button type="button" data-ir="montar">Montar outra</button></div>'
        : '<button type="button" data-ir="montar">Montar trade</button>');
  }
  function tLembrete() {
    var l = S.lembrete;
    return '<h2>Lembrete de trade ad</h2>' +
      (l ? '<div><span class="mini">Próximo às</span><b class="prox">' + l.proximo + '</b><span class="mini">' +
        (l.faltam === 1 ? 'Falta 1' : 'Faltam ' + l.faltam) + ', até ' + l.fim + '</span></div>'
        : '<p class="mini">Avisa a cada 15 min. O toque abre os Trade Ads.</p>') +
      '<div class="hs"><button type="button" data-a="lembrar" data-h="2" aria-label="Lembrar por 2 horas">2 h</button>' +
      '<button type="button" data-a="lembrar" data-h="4" aria-label="Lembrar por 4 horas">4 h</button></div>' +
      (l ? '<button type="button" data-a="cancelar">Cancelar</button>' : '') + voto('lembrete');
  }
  function tContador() {
    var s = '';
    for (var k = 0; k < S.maximo; k++) s += '<i' + (k < S.enviadas ? ' class="on"' : '') + '></i>';
    return '<h2>Enviadas em 24 h</h2><b>' + S.enviadas + '</b><div class="pontos" aria-hidden="true">' + s + '</div>' +
      '<p class="mini">Conta só os seus "Sim". ' + S.maximo + ' é o limite que a comunidade cita, sem confirmação.</p>';
  }
  function tVelocidade() {
    var t = S.tempo;
    var ms = function (x) { return x === null ? 'travou' : num(x) + ' ms'; };
    return '<h2>Tempo de tela</h2>' + (t ? '<div><span class="mini">Leve</span><b>' + ms(t.leve) + '</b><span class="mini">Pesada, ' + t.kb + ' KB</span><b>' + ms(t.pesada) + '</b></div>'
      : '<p class="mini">Compara montar uma tela leve e uma pesada.</p>') +
      '<button type="button" data-a="medir" style="margin-top:auto">' + (t ? 'Medir de novo' : 'Medir') + '</button>';
  }
  function tAvisos() {
    var um = function (k, titulo, texto, botao) {
      return '<div class="av"><div><h2>' + titulo + '</h2><p class="mini cinza">' + texto + '</p></div><button type="button" data-a="avisar" data-k="' + k + '">' + botao + '</button>' + voto(k) + '</div>';
    };
    return '<h2>Avisos</h2>' +
      um('botoes', 'Com botões', 'Segure o aviso: aparecem 2 botões.', 'Mandar em 10 s') +
      um('bloqueado', 'iPhone bloqueado', 'Bloqueie a tela e veja se chega na hora.', 'Mandar em 1 min') +
      um('abrett', 'Toque abre o TT', S.peloAviso ? 'O toque já abriu o TT às ' + S.peloAviso + '.' : 'Feche o TT e toque no aviso.', 'Mandar em 10 s') +
      um('abresafari', 'Toque abre o Safari', 'O toque deve abrir os Trade Ads.', 'Mandar em 10 s');
  }
  function tRelatorio() {
    return '<div class="linha"><h2>Relatório</h2><span class="mini">' + Object.keys(S.votos).length + ' de ' + S.testes + ' testes respondidos</span></div>' +
      '<button type="button" data-a="copiar">Copiar relatório</button>';
  }

  // ----- Mass Send -----
  function vagas(l, itens) {
    var h = itens.map(function (i) {
      return '<button type="button" class="vaga" data-a="tirar" data-lado="' + l + '" data-id="' + e(i.id) + '" aria-label="Tirar ' + e(i.nome) + '">' +
        foto(i) + '<span class="nm">' + e(i.nome) + '</span><span class="cinza">' + preco(i) + '</span></button>';
    }).join('');
    if (itens.length < S.ladoMax) h += '<button type="button" class="vaga mais" data-ir="escolher" data-lado="' + l + '" aria-label="Adicionar item">+</button>';
    return '<div class="vagas">' + h + '</div>';
  }
  function ladoMontar(l, titulo, x) {
    return '<div class="lado"><h3>' + titulo + '</h3><b class="tot">' + num(x.value) + '</b><span class="mini cinza">RAP ' + num(x.rap) + '</span>' + vagas(l, x.itens) + '</div>';
  }
  function seg(k, valores, atual, texto) {
    return '<div class="seg">' + valores.map(function (v) {
      return '<button type="button" data-a="filtro" data-k="' + k + '" data-v="' + v + '" aria-pressed="' + (v === atual) + '"' + (v === atual ? ' class="on"' : '') + '>' + texto(v) + '</button>';
    }).join('') + '</div>';
  }
  function tMontar() {
    var h = cab('Montar trade', 'inicio');
    if (S.falta === 'tudo') return h + vazio('Abra o Trade Helper primeiro', 'O TT usa os itens e anúncios que ele guarda. Depois volte e releia.') + RELER;
    var T = S.trade;
    var F = S.filtros;
    var pronto = T.dou.itens.length && T.quero.itens.length;
    h += '<div class="lados">' + ladoMontar('dou', 'Você dá', T.dou) + ladoMontar('quero', 'Você quer', T.quero) + '</div>' +
      '<div class="dif">' + dif(T.pct) + '</div>' +
      (T.dou.itens.length || T.quero.itens.length ? '<p class="mini cinza">Toque num item para tirar. Sem value, conta o RAP.</p>' : '') +
      '<div><h3>Anúncio de até</h3>' + seg('idade', S.idades, F.idade, function (v) { return v < 60 ? v + ' min' : v / 60 + ' h'; }) + '</div>' +
      '<div><h3>Pular quem abri nos últimos</h3>' + seg('dias', S.dias, F.dias, function (v) { return v === 1 ? '1 dia' : v + ' dias'; }) + '</div>' +
      '<button type="button" class="chave' + (F.ambos ? ' on' : '') + '" data-a="filtro" data-k="ambos" aria-pressed="' + F.ambos + '">' + (F.ambos ? '✓ ' : '') + 'Só quem combina dos dois lados</button>';
    if (S.falta === 'anuncios') h += vazio('Sem anúncios guardados', 'Abra a aba Anúncios no Trade Helper. Depois volte e releia.') + RELER;
    else h += '<button type="button" class="grande" data-a="ensaiar"' + (pronto ? '' : ' disabled') + '>Ver ensaio</button>' + RELER;
    if (S.nunca.length) {
      var ab = !!abertos.nunca;
      h += '<button type="button" data-abre="nunca" aria-expanded="' + ab + '">' + (ab ? 'Fechar lista' : 'Lista do nunca mais (' + S.nunca.length + ')') + '</button>' +
        (ab ? '<ul class="lista">' + S.nunca.map(function (x) {
          return '<li><span>' + e(x.nome) + '</span><button type="button" data-a="desfazer" data-u="' + e(x.u) + '">Desfazer</button></li>';
        }).join('') + '</ul>' : '');
    }
    return h;
  }

  function tEscolherTopo() {
    return cab(lado === 'dou' ? 'O que você dá' : 'O que você quer', 'montar') +
      '<p class="cinza">' + S.trade[lado].itens.length + ' de ' + S.ladoMax + ' escolhidos</p>';
  }
  function tLista() {
    var q = $('busca').value.trim();
    var ja = S.trade[lado].itens;
    var itens;
    var titulo = '';
    if (lado === 'dou') {
      itens = S.inv.filter(function (i) { return i.nome.toLowerCase().indexOf(q.toLowerCase()) >= 0; });
      if (!itens.length) return vazio(q ? 'Nada com esse nome' : 'Nenhum item livre', q ? 'Tente outro pedaço do nome.' : 'Itens em hold ou desmarcados no Trade Helper não aparecem.');
    } else if (q.length < 2) {
      itens = S.alvos;
      titulo = '<h3 class="cinza" style="margin-bottom:8px">Seus alvos</h3>';
      if (!itens.length) return vazio('Digite o nome do item', 'Os alvos que você marcar no Trade Helper aparecem aqui.');
    } else {
      if (busca.q !== q) return '<p class="cinza">Buscando…</p>';
      itens = busca.itens;
      if (!itens.length) return vazio('Nada com esse nome', 'Tente outro pedaço do nome ou a sigla.');
    }
    return titulo + itens.map(function (i) {
      var usados = ja.filter(function (x) { return x.id === i.id; }).length;
      var fim = ja.length >= S.ladoMax || (lado === 'dou' && usados >= i.livres);
      return '<button type="button" class="escolha" data-a="por" data-lado="' + lado + '" data-id="' + e(i.id) + '"' + (fim ? ' disabled' : '') + '>' + foto(i) +
        '<span><span class="nm">' + e(i.nome) + '</span><span class="mini cinza">' + (i.value != null ? 'Value ' + num(i.value) + ', ' : '') + 'RAP ' + num(i.rap) +
        (i.livres > 1 ? ', ' + i.livres + ' cópias' : '') + '</span>' + (i.projected ? ' <span class="mini risco">projected</span>' : '') + '</span><b>' + (usados ? '✓' + (usados > 1 ? usados : '') : '+') + '</b></button>';
    }).join('');
  }

  function grupo(c) {
    return c.of && c.pd ? 'combina dos dois lados' : c.of ? 'oferece o que você quer' : 'pede o que você dá';
  }
  function tEnsaio() {
    var E = S.ensaio;
    var h = cab('Ensaio', 'montar');
    if (!E) return h + vazio('O ensaio mudou', 'Volte e toque em Ver ensaio.');
    var r = S.rodada;
    var pedem = E.n - E.oferecem;
    h += '<div class="lados"><div class="lado"><h3>Entram</h3><b class="tot verde">' + E.n + '</b><span class="mini cinza">' + E.oferecem + (E.oferecem === 1 ? ' oferece' : ' oferecem') + ', ' + pedem + (pedem === 1 ? ' só pede' : ' só pedem') + '</span></div>' +
      '<div class="lado"><h3>Pulados</h3><b class="tot">' + E.nPulados + '</b><span class="mini cinza">motivo de cada um abaixo</span></div></div>';
    if (E.n) {
      h += '<p class="mini cinza">Vale o que está no anúncio. A pessoa pode já ter trocado o item.' + (pedem ? ' Quem só pede pode nem ter o que você quer.' : '') + '</p>' +
        '<button type="button" class="grande" data-a="comecar">Começar</button>' +
        (r && r.pos < r.total ? '<p class="mini risco">Substitui a fila que parou em ' + (r.pos + 1) + ' de ' + r.total + '.</p>' : '') +
        '<h3>Quem entra</h3><ul class="lista">' + E.entram.map(function (c) {
          return '<li><span>' + e(c.nome) + '</span><span class="mini ' + (c.of ? 'verde' : 'cinza') + '">' + grupo(c) + ', ' + c.idade + '</span></li>';
        }).join('') + '</ul>';
    } else h += vazio('Ninguém entrou', 'Aumente a idade do anúncio, troque os itens ou atualize os Anúncios no Trade Helper.');
    if (E.nPulados) {
      h += '<h3>Quem foi pulado</h3><ul class="lista">' + E.pulados.map(function (c) {
        return '<li><span>' + e(c.nome) + '</span><span class="mini cinza">' + c.motivo + '</span></li>';
      }).join('') + '</ul>' + (E.nPulados > E.pulados.length ? '<p class="mini cinza">E mais ' + (E.nPulados - E.pulados.length) + '.</p>' : '');
    }
    if (E.semRelacao) h += '<p class="mini cinza">Outras ' + E.semRelacao + ' pessoas não citam nenhum desses itens.</p>';
    return h;
  }

  function item(i) {
    return '<div class="it' + (i.bate ? ' bate' : '') + '">' + foto(i) + '<div><span class="nm">' + e(i.nome) + '</span><small>' + preco(i) + '</small>' +
      (i.projected ? '<small class="risco">projected</small>' : '') + '</div></div>';
  }
  function nomes(l) {
    return l.itens.map(function (i) { return e(i.nome); }).join(' + ');
  }
  function tRodar() {
    var r = S.rodada;
    var h = cab('Mass Send', 'inicio');
    if (!r) return h + vazio('Nenhuma fila', 'Monte uma trade para começar.') + '<button type="button" class="grande" data-ir="montar">Montar trade</button>';
    if (!r.pessoa) {
      return h + vazio('Fila terminada', 'Você passou por ' + r.total + (r.total === 1 ? ' pessoa.' : ' pessoas.')) +
        '<div class="lados"><div class="lado"><h3>Enviadas</h3><b class="tot verde">' + r.sim + '</b></div><div class="lado"><h3>Não enviadas</h3><b class="tot">' + r.nao + '</b></div>' +
        '<div class="lado"><h3>Puladas</h3><b class="tot">' + r.pulou + '</b></div><div class="lado"><h3>Nunca mais</h3><b class="tot">' + r.nunca + '</b></div></div>' +
        '<button type="button" class="grande" data-a="encerrar">Montar outra</button>';
    }
    var p = r.pessoa;
    var u = ' data-u="' + p.u + '"';
    var cheio = S.enviadas >= S.maximo;
    h += '<div><div class="linha mini cinza" style="margin-bottom:6px"><span>' + (r.pos + 1) + ' de ' + r.total + '</span><span>' + S.enviadas + ' enviadas em 24 h</span></div>' +
      '<div class="barra"><i style="width:' + (r.pos / r.total * 100).toFixed(1) + '%"></i></div></div>' +
      '<div><div class="quem">' + e(p.nome) + '</div><div class="sub"><span class="' + (p.of ? 'verde' : 'risco') + '">' + grupo(p) + '</span><span class="cinza">anúncio há ' + p.idade + '</span></div></div>' +
      '<div class="resumo"><div><span class="mini cinza">Você dá</span><div>' + nomes(r.trade.dou) + '</div></div>' +
      '<div><span class="mini cinza">Você quer</span><div>' + nomes(r.trade.quero) + '</div></div>' +
      '<div class="linha"><span>' + num(r.trade.dou.value) + ' por ' + num(r.trade.quero.value) + '</span><b class="' + (r.trade.pct < -0.049 ? 'risco' : 'verde') + '">' + pct(r.trade.pct) + '</b></div>' +
      (r.semItem ? '<p class="risco">Um item seu não está mais livre.</p>' : '') +
      '<button type="button" data-a="resumo" style="background:var(--risco)">Copiar resumo</button></div>' +
      '<div class="lados"><div class="lado"><h3>No anúncio, dá</h3>' + (p.da.map(item).join('') || '<p class="mini cinza">nenhum item</p>') +
      (p.robux ? '<div class="it"><span class="ft">R$</span><div><span class="nm">Robux</span><small>' + num(p.robux) + '</small></div></div>' : '') + '</div>' +
      '<div class="lado"><h3>No anúncio, pede</h3>' + (p.pede.map(item).join('') || (p.tags.length ? '' : '<p class="mini cinza">nenhum item</p>')) +
      (p.tags.length ? '<p class="mini cinza">' + e(p.tags.join(', ')) + '</p>' : '') + '</div></div>' +
      '<p class="mini cinza">É a oferta do anúncio. Confira no Roblox se a pessoa ainda tem o item.</p>' +
      '<div><h3>Abrir a trade</h3><div class="seg">' + [['safari', 'No Safari'], ['dentro', 'Dentro do TT']].map(function (m) {
        return '<button type="button" data-a="modo" data-m="' + m[0] + '" aria-pressed="' + (S.modo === m[0]) + '"' + (S.modo === m[0] ? ' class="on"' : '') + '>' + m[1] + '</button>';
      }).join('') + '</div></div>' +
      voto(S.modo, S.modo === 'dentro' ? 'Abrir dentro do TT funcionou?' : 'Abrir no Safari funcionou?') +
      (abertos.encerrar ? '<div class="dupla"><button type="button" data-a="encerrar">Encerrar e perder o lugar</button><button type="button" data-abre="encerrar">Manter</button></div>'
        : '<button type="button" data-abre="encerrar">Encerrar fila</button>');
    // Botões presos embaixo: não mudam de lugar entre uma pessoa e outra.
    return h + '<div class="pe">' + (r.espera
      ? '<h3>Mandou?</h3><div class="dupla"><button type="button" class="grande" data-a="mandou" data-r="sim"' + u + '>Sim</button><button type="button" class="grande" style="background:var(--luz)" data-a="mandou" data-r="nao"' + u + '>Não</button></div>' +
        '<button type="button" data-a="abrir"' + u + (cheio ? ' disabled' : '') + '>Abrir de novo</button>'
      : '<button type="button" class="grande" data-a="abrir"' + u + (cheio ? ' disabled' : '') + '>' + (cheio ? 'Limite de 24 h atingido' : 'Abrir trade') + '</button>' +
        '<div class="dupla"><button type="button" data-a="pular"' + u + '>Pular</button><button type="button" data-a="nunca"' + u + '>Nunca mais</button></div>') + '</div>';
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
    por('mass', tMass());
    por('lembrete', tLembrete());
    por('contador', tContador());
    por('velocidade', tVelocidade());
    por('avisos', tAvisos());
    por('relatorio', tRelatorio());
    por('montar', tMontar());
    por('ensaio', tEnsaio());
    por('rodar', tRodar());
    if (tela === 'escolher') {
      por('esc-topo', tEscolherTopo());
      por('lista', tLista());
    }
  }
  function ir(nova) {
    if (nova === tela) return;
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    $('t-' + tela).classList.remove('on');
    tela = nova;
    if (nova === 'escolher') $('busca').value = '';
    abertos.encerrar = false;
    desenhar();
    // Conteúdo novo começa no topo; Início e Montar ficam onde estavam.
    if (nova === 'escolher' || nova === 'ensaio' || nova === 'rodar') $('t-' + nova).scrollTop = 0;
    $('t-' + nova).classList.add('on');
  }
  function toast(txt) {
    var t = $('toast');
    t.textContent = txt;
    t.classList.add('on');
    clearTimeout(tempoToast);
    tempoToast = setTimeout(function () { t.classList.remove('on'); }, 3000);
  }

  window.receber = function (novo) {
    S = novo;
    ocupado = 0;
    desenhar();
    if (S.ir) ir(S.ir);
    if (S.aviso) toast(S.aviso);
    return 1;
  };
  window.receberBusca = function (r) {
    if (lado !== 'quero' || r.q !== $('busca').value.trim()) return 1; // já digitou outra coisa
    busca = r;
    if (tela === 'escolher') por('lista', tLista());
    return 1;
  };
  window.addEventListener('error', function (ev) {
    if (ev.message) pedir('erro', { msg: ev.message + ' linha ' + ev.lineno });
  });

  $('busca').addEventListener('input', function () {
    por('lista', tLista());
    clearTimeout(tempoBusca);
    var q = $('busca').value.trim();
    if (lado === 'quero' && q.length >= 2 && busca.q !== q) tempoBusca = setTimeout(function () { pedir('buscar', { q: q }); }, 250);
  });
  document.addEventListener('click', function (ev) {
    var b = ev.target.closest ? ev.target.closest('button') : null;
    if (!b || b.disabled) return;
    var abre = b.getAttribute('data-abre');
    if (abre) {
      abertos[abre] = !abertos[abre];
      desenhar();
      return;
    }
    // Um pedido por vez; se a resposta não vier em 5 s, libera.
    if (Date.now() - ocupado < 5000) return;
    var destino = b.getAttribute('data-ir');
    if (destino) {
      if (destino === 'escolher') lado = b.getAttribute('data-lado');
      ir(destino);
      return;
    }
    var acao = b.getAttribute('data-a');
    if (!acao) return;
    ocupado = Date.now();
    if (acao === 'medir') {
      b.textContent = 'Medindo…';
      feito.velocidade = null; // redesenha mesmo se o resultado for igual
    }
    var d = {};
    ['id', 'r', 'h', 'm', 'u', 'k', 'v', 'lado'].forEach(function (k) {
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
  const camada = (id, dentro, on) => '<div class="tela' + (on ? ' on' : '') + '" id="t-' + id + '">' + dentro + '</div>';
  const bloco = (id, classe) => '<section class="t ' + classe + '" id="' + id + '"></section>';
  return '<!doctype html><html lang="pt-BR"><head><meta charset="utf-8">' +
    '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"><title>Trade Test</title><style>' + CSS + '</style></head><body>' +
    camada('inicio', '<div class="dentro"><h1>Trade Test</h1><main class="mosaico">' +
      bloco('mass', 'larga cor mass') + bloco('pulso', 'larga escura') + bloco('lembrete', 'cor lemb') + bloco('contador', 'cor cont') +
      bloco('velocidade', 'cor vel') + bloco('avisos', 'larga escura') + bloco('relatorio', 'larga cor rel') + '</main></div>', true) +
    camada('montar', '<div class="dentro coluna" id="montar"></div>') +
    camada('escolher', '<div class="dentro coluna"><div class="coluna" id="esc-topo"></div>' +
      '<input id="busca" type="search" placeholder="Nome do item" aria-label="Nome do item" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false">' +
      '<div id="lista"></div></div>') +
    camada('ensaio', '<div class="dentro coluna" id="ensaio"></div>') +
    camada('rodar', '<div class="dentro coluna" id="rodar"></div>') +
    '<div class="toast" id="toast" role="status" aria-live="polite"></div>' +
    '<script>(' + pagina.toString() + ')(' + serializar(PONTE) + ',' + serializar(estado) + ');</script></body></html>';
}

async function executar(ctx) {
  DIR = ctx.dir;
  if (ctx.origem) pulsar(ctx.origem);
  else await abrirTela(ctx);
}

module.exports = { executar };
