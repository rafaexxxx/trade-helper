// Trade Test (TT): laboratório separado do Trade Helper. Carregado por tt/colar.js.
// Só lê os arquivos do Trade Helper; tudo que grava fica em Library/trade-test/.
// Não envia trade, não posta anúncio e não usa login, cookie, senha nem token.

const PONTE = 'https://trade-test.invalid/';
const URL_ANUNCIOS = 'https://www.rolimons.com/tradeadcreate';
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
const ONLINE = [1, 3, 7, 0]; // dias; 0 = tanto faz
const DONOS_MIN = 30; // cache da lista de donos
const PEGOU_DIAS = 30; // sem o último online: vale quem pegou o item há até isto
const MEMORIA_DIAS = 7; // "não tem mais" e "não aceita trade"
const OFERTA_DIAS = 4; // uma oferta sem resposta expira (número da comunidade)
const ENTRE_PEDIDOS_MS = 3000; // o mesmo ritmo do Trade Helper com o Rolimon's
const PAUSAS_MIN = [5, 15, 30]; // bloqueio do Rolimon's: cresce a cada um seguido
// Trava "Revisei": abaixo disto a régua do Rafael já diz "não vale" (no downgrade, qualquer perda).
const PERDA_MAX = { upgrade: -9, sidegrade: -3, downgrade: 0 };
const TESTES = {
  pulso: 'Segundo plano',
  lembrete: 'Lembrete de 15 em 15 min',
  botoes: 'Aviso com botões',
  bloqueado: 'Aviso com o iPhone bloqueado',
  abrett: 'Toque no aviso abre o TT',
  abresafari: 'Toque no aviso abre o Safari',
  safari: 'Safari abre a página de trade da pessoa',
  dentro: 'Dentro do TT abre a página de trade da pessoa',
  link: 'Trade abre com os itens já marcados',
};
const VOTOS = { sim: 'Funcionou', nao: 'Não funcionou', lado: 'Só um lado' }; // 'lado' só no link
const VOTOS_VERSAO = 3; // até a 2, safari, dentro e link foram respondidos por engano
const TESTE_PESSOAS = 3; // inventários consultados por teste de trade montada
const TESTE_VALE_MS = HORA; // depois disso as cópias podem ter mudado de dono
// Por que a pessoa não repete (est.vistos[u].m) e por que ela nunca mais entra (est.nunca[u].m).
const VISTO = { abri: 'você abriu', mandei: 'você mandou', semitem: 'não tinha mais o item', naoaceita: 'não aceitava trade', desisti: 'você desistiu' };
const NUNCA = { naoaceita: 'não aceita trade', naoresponde: 'não responde', outro: 'sem motivo' };
// Etapa do funil em que cada motivo corta: 1 ativas, 2 combinam, 3 sem repetir, 4 na fila.
const ETAPA = { velho: 1, parado: 1, semdata: 1, parte: 2, lado: 2, nunca: 3, aberto: 3, cheia: 4 };
const MOTIVOS = {
  parado: 'dono parado',
  semdata: 'dono sem data de online',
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
  if (m >= 48 * 60) return Math.floor(m / 1440) + ' dias';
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
  const votos = objeto(d.votos);
  if (!(d.votosVersao >= VOTOS_VERSAO)) for (const k of ['safari', 'dentro', 'link']) delete votos[k];
  const lt = objeto(d.linkTeste);
  return {
    votos, // teste -> { r (VOTOS), t }
    votosVersao: VOTOS_VERSAO,
    vistos: objeto(d.vistos), // userId -> { t, m (VISTO; sem m = abri) }
    nunca: objeto(d.nunca), // userId -> { n: nome, t, m (NUNCA) }
    enviadas: lista(d.enviadas).filter((t) => t > 0), // ms de cada "Sim" em "Mandou?"
    mandadas: lista(d.mandadas).filter((x) => x && Array.isArray(x.dou)), // { t, dou }: para o aviso de cópia repetida
    revisado: String(d.revisado || ''), // a trade ruim em que ele marcou "Revisei"
    online: d.online || null, // teste do último online: { t, item, total, com, d1, d7 }
    // Teste da trade já montada: { t, u, nome, meu: { id, uaid }, dela: { id, uaid }, aberto (ms ou 0), modo }.
    linkTeste: lt.u && lt.meu && lt.dela ? lt : null,
    modo: d.modo === 'dentro' ? 'dentro' : 'safari',
    lembrete: d.lembrete && d.lembrete.ini > 0 ? d.lembrete : null, // { ini, n, url }
    dou: lista(d.dou).map(String).slice(0, LADO_MAX),
    quero: lista(d.quero).map(String).slice(0, LADO_MAX),
    filtros: {
      idade: IDADES.indexOf(f.idade) >= 0 ? f.idade : 120,
      dias: DIAS.indexOf(f.dias) >= 0 ? f.dias : 3,
      ambos: !!f.ambos,
      donos: f.donos !== false,
      online: ONLINE.indexOf(f.online) >= 0 ? f.online : 1,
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

async function agendarLembrete(ini, k, n) {
  const x = novoAviso(PREF_LEMBRETE + k, 'Hora do trade ad', 'Toque para criar o anúncio. Aviso ' + k + ' de ' + n + '.');
  x.setTriggerDate(new Date(ini + k * LEMBRETE_MIN * MIN));
  await x.schedule();
}

// Lembrete criado com outro endereço: reagenda só os que faltam, nos mesmos horários, uma vez.
async function corrigirLembretes(est) {
  const l = est.lembrete;
  if (!l || l.url === URL_ANUNCIOS) return;
  const ids = await idsPendentes();
  for (let k = 1; k <= l.n; k++) {
    // Quase na hora fica como está: reagendar poderia disparar agora ou perder o aviso.
    if (ids.indexOf(PREF_LEMBRETE + k) < 0 || l.ini + k * LEMBRETE_MIN * MIN < Date.now() + 10000) continue;
    await agendarLembrete(l.ini, k, l.n);
  }
  l.url = URL_ANUNCIOS;
  salvar(est);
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
    for (let k = 1; k <= n; k++) await agendarLembrete(ini, k, n);
    const sobra = ids.filter((id) => ehLembrete(id) && Number(id.slice(PREF_LEMBRETE.length)) > n);
    if (sobra.length) await Notification.removePending(sobra);
  } catch (e) {
    await cancelarLembretes(est);
    throw e;
  }
  est.lembrete = { ini, n, url: URL_ANUNCIOS };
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
    n.addAction('Criar trade ad', URL_ANUNCIOS, false);
    n.addAction('Abrir o Trade Test', enderecoTT('?de=aviso'), false);
  } else if (k === 'bloqueado') {
    n = novoAviso(id, 'Teste com o iPhone bloqueado', 'Era para chegar às ' + hora(Date.now() + MIN) + '. Chegou na hora?');
    segundos = 60;
  } else if (k === 'abrett') {
    n = novoAviso(id, 'Toque aqui: abre o TT', 'Deve abrir o Trade Test.');
    n.openURL = enderecoTT('?de=aviso');
  } else {
    n = novoAviso(id, 'Toque aqui: abre o Safari', 'Deve abrir a criação do trade ad no Safari.');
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

// ---------- Rede: só páginas públicas do Rolimon's, um pedido por vez ----------
const dirTH = () => fm.joinPath(fm.joinPath(fm.libraryDirectory(), 'trade-helper'), 'dados');

// Até quando (ms) o Rolimon's está em pausa: a do Trade Helper (só leitura) ou a do TT. 0 = livre.
function pausaAte() {
  const ate = Math.max(Number(objeto(lerArquivo(dirTH(), 'bloqueio')).ate) || 0, Number(objeto(ler('bloqueio')).ate) || 0);
  return ate > Date.now() ? ate : 0;
}

function marcarPausa(motivo) {
  const seguidos = Math.min((Number(objeto(ler('bloqueio')).seguidos) || 0) + 1, PAUSAS_MIN.length);
  gravar('bloqueio', { ate: Date.now() + PAUSAS_MIN[seguidos - 1] * MIN, seguidos, motivo });
}

const SEM_INTERNET = 'sem resposta da internet';
let filaRede = Promise.resolve();
let ultimoPedido = 0;
// Uma tentativa só. aindaVale() = false depois da espera: não pede e devolve null.
function pedirRede(url, segundos, aindaVale) {
  const p = filaRede.then(async () => {
    const falta = ENTRE_PEDIDOS_MS - (Date.now() - ultimoPedido);
    if (falta > 0) await esperar(falta);
    if (aindaVale && !aindaVale()) return null;
    const ate = pausaAte();
    if (ate) throw new Error("Rolimon's em pausa até " + hora(ate));
    ultimoPedido = Date.now();
    const r = new Request(url);
    r.timeoutInterval = segundos;
    let texto;
    try {
      texto = await Promise.race([r.loadString(), esperar((segundos + 5) * 1000)]);
    } catch (e) {
      throw new Error(SEM_INTERNET);
    }
    if (texto === null || texto === undefined) throw new Error(SEM_INTERNET);
    const status = r.response ? r.response.statusCode : 0;
    const titulo = /<title[^>]*>([^<]*)<\/title>/i.exec(texto.slice(0, 8000));
    const desafio = !!titulo && /just a moment|cloudflare|attention required/i.test(titulo[1]);
    if (status === 403 || status === 429 || status === 503 || desafio) {
      marcarPausa(desafio ? 'desafio do Cloudflare' : 'HTTP ' + status);
      throw new Error("Rolimon's em pausa até " + hora(pausaAte()));
    }
    if (status !== 200) throw new Error('HTTP ' + status);
    if (objeto(ler('bloqueio')).seguidos) gravar('bloqueio', {});
    return texto;
  });
  filaRede = p.catch(() => null);
  return p;
}

// Lista ou objeto de "var nome = {...};" na página. undefined = não existe; null = não deu para ler.
function lerVariavel(texto, nome) {
  const m = new RegExp('var\\s+' + nome + '\\s*=\\s*').exec(texto);
  if (!m) return undefined;
  const ini = m.index + m[0].length;
  let prof = 0;
  let aspas = '';
  for (let k = ini; k < texto.length; k++) {
    const c = texto[k];
    if (aspas) {
      if (c === '\\') k++;
      else if (c === aspas) aspas = '';
    } else if (c === '"' || c === "'") aspas = c;
    else if (c === '{' || c === '[') prof++;
    else if (c === '}' || c === ']') {
      prof--;
      if (prof <= 0) {
        try {
          return JSON.parse(texto.slice(ini, k + 1));
        } catch (e) {
          return null;
        }
      }
    } else if (!prof && c === ';') return null;
  }
  return null;
}

// Segundos, ms ou texto de data -> ms (0 = sem data).
function msDe(v) {
  const n = Number(v);
  if (n > 0) return n > 1e11 ? n : n * 1000;
  const t = typeof v === 'string' ? Date.parse(v) : NaN;
  return t > 0 ? t : 0;
}

// Donos Premium do item: { em, donos: [[userId, nome, último online ms, pegou o item ms]] }.
async function carregarDonos(id) {
  const cache = objeto(ler('donos'));
  const g = objeto(cache[id]);
  if (Array.isArray(g.donos) && Date.now() - g.em < DONOS_MIN * MIN) return g;
  const bc = lerVariavel(await pedirRede('https://www.rolimons.com/item/' + encodeURIComponent(id), 20), 'bc_copies_data');
  if (bc === undefined) throw new Error('a página não trouxe a lista de donos');
  if (!bc || !Array.isArray(bc.owner_ids)) throw new Error('não consegui ler a lista de donos');
  const porId = {};
  bc.owner_ids.forEach((x, k) => {
    const u = String(x);
    if (!/^[1-9]\d*$/.test(u) || u === '1') return; // 1 = conta do Roblox
    const d = porId[u] || (porId[u] = [u, String(lista(bc.owner_names)[k] || ''), 0, 0]);
    d[2] = Math.max(d[2], msDe(lista(bc.bc_last_online)[k]));
    d[3] = Math.max(d[3], msDe(lista(bc.bc_updated)[k]));
  });
  const novo = { em: Date.now(), donos: Object.keys(porId).map((u) => porId[u]) };
  cache[id] = novo;
  for (const velho of Object.keys(cache).sort((a, b) => cache[b].em - cache[a].em).slice(3)) delete cache[velho];
  try {
    gravar('donos', cache);
  } catch (e) {
    anotarErro('guardar donos', e); // vale nesta abertura do mesmo jeito
  }
  return novo;
}

// Inventário público da pessoa da vez, só nesta abertura: { t, livres: { id: [uaid] }, presos: { id: n } } ou { t, erro }.
const INV = {};
async function conferirPessoa(u, aindaVale) {
  try {
    const texto = await pedirRede('https://api.rolimons.com/players/v1/playerassets/' + u, 15, aindaVale);
    if (texto === null) return;
    let j = null;
    try {
      j = JSON.parse(texto);
    } catch (e) {
      throw new Error('resposta ilegível');
    }
    if (!j || !j.success) throw new Error("o Rolimon's não respondeu sobre essa pessoa");
    if (j.playerPrivacyEnabled) throw new Error('inventário privado');
    const assets = objeto(j.playerAssets);
    // Lista vazia pode ser falha do Rolimon's: não vira "não tem".
    if (!Object.keys(assets).length) throw new Error('o inventário veio vazio');
    const holds = {};
    for (const h of lista(j.holds)) holds[String(h)] = 1;
    const r = { t: Date.now(), livres: {}, presos: {} };
    for (const id of Object.keys(assets)) {
      const copias = lista(assets[id]).map(String);
      r.livres[id] = copias.filter((x) => !holds[x]);
      r.presos[id] = copias.length - r.livres[id].length;
    }
    INV[u] = r;
  } catch (e) {
    INV[u] = { t: Date.now(), erro: (e && e.message) || String(e) };
  }
}

// ---------- 4. Mass Send (somente leitura dos dados do Trade Helper) ----------
let TH = { falta: 'tudo', eu: 0, meus: {}, uaids: {}, catalogo: {}, anuncios: [], alvos: [], fotos: {} };
let PLANO = null; // o ensaio que está na tela; "Começar" usa exatamente ele

function lerTradeHelper() {
  const r = { falta: 'tudo', eu: 0, meus: {}, uaids: {}, catalogo: {}, anuncios: [], alvos: [], fotos: {} };
  const dir = dirTH();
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
      const livres = lista(rolimons.assets[id]).map(String).filter((u) => !presos[u]);
      if (livres.length) r.uaids[id] = livres;
    }
  } else {
    if (!itensRoblox.length) return r;
    for (const x of itensRoblox) {
      if (x && x.assetId && !x.isOnHold) (r.uaids[x.assetId] = r.uaids[x.assetId] || []).push(String(x.userAssetId));
    }
  }
  for (const id of Object.keys(r.uaids)) r.meus[id] = r.uaids[id].length;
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

// Perda grande ou projected no que ele recebe: null = nada a revisar.
function verTrava(est) {
  if (!est.dou.length || !est.quero.length) return null;
  const c = compararLados(est.dou, est.quero);
  const forma = est.quero.length < est.dou.length ? 'upgrade' : est.quero.length > est.dou.length ? 'downgrade' : 'sidegrade';
  const motivos = [];
  if (c.pct === null) motivos.push('Não deu para comparar os valores.');
  else if (c.pct < PERDA_MAX[forma] - 0.049) {
    motivos.push('Você perde ' + fmtNum(c.dou.value - c.quero.value) + ' (' + textoPct(c.pct) + '). Num ' + forma + (PERDA_MAX[forma] ? ', o seu limite é ' + PERDA_MAX[forma] + '%.' : ', você deveria ganhar.'));
  }
  for (const i of c.quero.itens) if (i.projected) motivos.push(i.nome + ' está projected: o RAP pode estar inflado.');
  if (!motivos.length) return null;
  const chave = [est.dou.join(), est.quero.join()].concat(motivos).join('|');
  return { motivos, chave, ok: est.revisado === chave };
}

// Trades mandadas pelo TT e ainda sem prazo vencido que usam o item.
const abertasCom = (est, id) => est.mandadas.filter((m) => Date.now() - m.t < OFERTA_DIAS * DIA && m.dou.indexOf(id) >= 0).length;
function avisosCopia(est, dou) {
  return dou.filter((id, k) => dou.indexOf(id) === k).map((id) => {
    const n = abertasCom(est, id);
    const livres = TH.meus[id] || 0;
    if (!n || !livres || n < livres) return null;
    return descreverItem(id).nome + ': ' + livres + (livres === 1 ? ' cópia livre para ' : ' cópias livres para ') + n +
      (n === 1 ? ' trade mandada' : ' trades mandadas') + ' pelo TT em ' + OFERTA_DIAS + ' dias. Vale a primeira aceita.';
  }).filter(Boolean);
}

const quandoDe = (c) => (c.ms ? 'anúncio há ' + haQuanto(c.ms) : c.on ? 'online há ' + haQuanto(c.on) : c.upd ? 'pegou o item há ' + haQuanto(c.upd) : 'sem data');

// Uma vez por pessoa. of = tem ou oferece o que ele quer (grupo principal); pd = pede algo que ele dá.
// D = { id, em, donos } da busca de donos, ou null.
function montarPlano(est, D) {
  const agora = Date.now();
  const F = est.filtros;
  const pessoas = {};
  const semRelacao = {};
  const de = (u, nome) => pessoas[u] || (pessoas[u] = { u, nome: nome || 'Usuário ' + u, ad: null, velho: false, dono: null });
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
    const p = de(u, String(ad[3] || ''));
    if (agora - ms > F.idade * MIN) {
      p.velho = true;
      continue;
    }
    // O anúncio que mais combina; empatou, o mais novo.
    const nota = of * 2 + pd;
    if (p.ad && (p.ad.nota > nota || (p.ad.nota === nota && p.ad.ms >= ms))) continue;
    p.ad = {
      nota, ms, of, pd, da: ad[4].map(String), pede: ad[6].map(String),
      robux: Math.max(Number(ad[5]) || 0, 0), tags: lista(ad[7]).map(String).slice(0, 4),
    };
  }
  const donos = D ? D.donos.filter((d) => Number(d[0]) !== TH.eu) : [];
  const temOnline = donos.filter((d) => d[2]).length * 2 >= donos.length;
  for (const d of donos) de(d[0], d[1]).dono = d;

  const todos = Object.keys(pessoas).map((u) => {
    const p = pessoas[u];
    const a = p.ad;
    const on = p.dono ? p.dono[2] : 0;
    const upd = p.dono ? p.dono[3] : 0;
    // Dono que passa no filtro de ativo. Se quase ninguém veio com online, vale quando pegou o item.
    let parado = null;
    if (p.dono && F.online) {
      if (on) parado = agora - on > F.online * DIA ? 'parado' : null;
      else if (temOnline) parado = 'semdata';
      else if (upd) parado = agora - upd > PEGOU_DIAS * DIA ? 'parado' : null;
    }
    const c = {
      u: Number(u), nome: p.nome, on, upd, dono: p.dono ? 1 : 0, motivo: null, nota: '',
      ms: a ? a.ms : 0, of: p.dono || (a && a.of) ? 1 : 0, pd: a ? a.pd : 0,
      da: a ? a.da : [], pede: a ? a.pede : [], robux: a ? a.robux : 0, tags: a ? a.tags : [],
    };
    // Anúncio recente é sinal de ativo mesmo com o online antigo.
    c.ativo = Math.max(c.ms, on || upd);
    const v = est.vistos[u];
    const m = v && VISTO[v.m] ? v.m : 'abri';
    const prazo = m === 'semitem' || m === 'naoaceita' ? MEMORIA_DIAS : F.dias;
    if (!a && (!p.dono || parado)) c.motivo = p.dono ? parado : 'velho';
    else if (!c.of && !c.pd) c.motivo = 'parte';
    else if (F.ambos && !(c.of && c.pd)) c.motivo = 'lado';
    else if (est.nunca[u]) {
      c.motivo = 'nunca';
      c.nota = 'nunca mais: ' + (NUNCA[est.nunca[u].m] || NUNCA.outro);
    } else if (v && agora - v.t < prazo * DIA) {
      c.motivo = 'aberto';
      c.nota = VISTO[m] + ' há ' + haQuanto(v.t);
    }
    return c;
  });
  const servem = todos.filter((c) => !c.motivo).sort((a, b) => b.of - a.of || b.ativo - a.ativo);
  for (const c of servem.slice(FILA_MAX)) c.motivo = 'cheia';
  const restam = (etapa) => todos.filter((c) => !c.motivo || ETAPA[c.motivo] > etapa).length;
  const funil = [
    ['achadas', todos.length],
    ['ativas', restam(1)],
    ['combinam', restam(2)],
    ['sem repetir', restam(3)],
    ['na fila', restam(4)],
  ];
  const zerou = funil.findIndex((x) => !x[1]);
  return {
    dou: est.dou.slice(),
    quero: est.quero.slice(),
    entram: servem.slice(0, FILA_MAX),
    pulados: todos.filter((c) => c.motivo).sort((a, b) => b.ativo - a.ativo),
    semRelacao: Object.keys(semRelacao).filter((u) => !pessoas[u]).length,
    funil,
    zerou: [
      'Ninguém dos anúncios' + (D ? ' nem dos donos' : '') + ' tem relação com esses itens.',
      'Quem zerou foi o filtro de atividade: aumente a idade do anúncio' + (D ? ' ou o "Dono online há até"' : '') + '.',
      F.ambos ? 'Quem zerou foi "Só quem combina dos dois lados".' : 'Quem zerou foram os itens: ninguém oferece tudo que você quer.',
      'Quem zerou foi a memória: todos já foram abertos há pouco ou estão no nunca mais.',
    ][zerou] || null,
  };
}

// Busca os donos do item mais valioso que ele quer (1 pedido) e monta o ensaio.
async function ensaiar(est) {
  let D = null;
  let erro = null;
  if (est.filtros.donos) {
    const id = est.quero.slice().sort((a, b) => valorDe(descreverItem(b)) - valorDe(descreverItem(a)))[0];
    try {
      const g = await carregarDonos(id);
      D = { id, em: g.em, donos: g.donos };
      const ha = (dias) => g.donos.filter((d) => d[2] && Date.now() - d[2] <= dias * DIA).length;
      est.online = { t: g.em, item: descreverItem(id).nome, total: g.donos.length, com: g.donos.filter((d) => d[2]).length, d1: ha(1), d7: ha(7) };
      salvar(est);
    } catch (e) {
      anotarErro('donos', e);
      erro = (e && e.message) || String(e);
    }
  }
  PLANO = montarPlano(est, D);
  PLANO.online = D ? est.online : null;
  PLANO.donosErro = erro;
}

// Endereço com as cópias já marcadas (uaid do Rolimon's dos dois lados). null = falta alguma cópia.
function montarLink(est) {
  const R = est.rodada;
  const c = R && R.lista[R.pos];
  const inv = c && INV[c.u];
  if (!inv || inv.erro) return null;
  const copias = (ids, deQuem, giro) => {
    const usei = {};
    return ids.map((id) => {
      const l = deQuem[id] || [];
      const k = usei[id] || 0;
      usei[id] = k + 1;
      return k < l.length ? l[(k + giro(id)) % l.length] : '';
    });
  };
  // Do meu lado passa para a próxima cópia a cada trade mandada.
  const meus = copias(R.dou, TH.uaids, (id) => abertasCom(est, id));
  const dela = copias(R.quero, inv.livres, () => 0);
  if (!meus.concat(dela).every((x) => /^\d+$/.test(x))) return null;
  return enderecoMontado(c.u, meus, dela);
}
const enderecoTrade = (u) => 'https://www.roblox.com/users/' + u + '/trade';
const enderecoMontado = (u, meus, dela) => enderecoTrade(u) + '?oitems=' + meus.join(',') + '&ritems=' + dela.join(',');

let FALHA_TESTE = null; // por que o último "Preparar teste" não achou ninguém
// Escolhe um item meu e um de alguém com anúncio recente. Devolve o motivo se não der, ou null.
async function prepararTeste(est) {
  relerTradeHelper(est);
  if (TH.falta === 'tudo') return 'Abra o Trade Helper primeiro: o TT ainda não vê os seus itens.';
  const bom = (id, uaids) => {
    const uaid = lista(uaids).find((x) => /^\d+$/.test(x));
    return uaid && TH.catalogo[id] && valorDe(descreverItem(id)) > 0 ? { id: String(id), uaid, valor: valorDe(descreverItem(id)) } : null;
  };
  // O meu mais barato: é só um teste.
  const meu = Object.keys(TH.meus).map((id) => bom(id, TH.uaids[id])).filter(Boolean).sort((a, b) => a.valor - b.valor)[0];
  if (!meu) return 'Nenhum item seu está livre agora.';
  if (!TH.anuncios.length) return 'Sem anúncios guardados. Abra a aba Anúncios no Trade Helper.';
  const limite = Date.now() - IDADES[IDADES.length - 1] * MIN;
  const vistos = {};
  const pessoas = TH.anuncios
    .filter((ad) => Array.isArray(ad) && Number(ad[1]) > limite && Number(ad[2]) > 0 && Number(ad[2]) !== TH.eu && lista(ad[4]).length && !est.nunca[ad[2]])
    .sort((a, b) => b[1] - a[1])
    .filter((ad) => !vistos[ad[2]] && (vistos[ad[2]] = true))
    .slice(0, TESTE_PESSOAS);
  if (!pessoas.length) return 'Os anúncios guardados são velhos. Atualize a aba Anúncios no Trade Helper.';
  let motivo = '';
  for (const ad of pessoas) {
    const u = String(Number(ad[2]));
    if (pausaAte()) return "Rolimon's em pausa até " + hora(pausaAte()) + '. Tente depois.';
    await conferirPessoa(u);
    const inv = INV[u];
    if (inv.erro) {
      motivo = inv.erro;
      if (motivo === SEM_INTERNET) return 'Não deu para conferir ninguém: ' + motivo + '.';
      continue;
    }
    // De preferência algo que a pessoa anunciou; do valor mais próximo do meu, sem ser menor.
    const dela = (ids) => {
      const l = ids.map((id) => bom(id, inv.livres[id])).filter(Boolean).sort((a, b) => a.valor - b.valor);
      return l.find((x) => x.valor >= meu.valor) || l[l.length - 1];
    };
    const item = dela(ad[4]) || dela(Object.keys(inv.livres));
    if (item) {
      est.linkTeste = { t: Date.now(), u, nome: String(ad[3] || 'Usuário ' + u), meu: { id: meu.id, uaid: meu.uaid }, dela: { id: item.id, uaid: item.uaid }, aberto: 0, modo: '' };
      salvar(est);
      return null;
    }
    motivo = 'nenhum item fora do hold';
  }
  if (pausaAte()) return "Rolimon's em pausa até " + hora(pausaAte()) + '. Tente depois.';
  return 'Olhei ' + pessoas.length + (pessoas.length === 1 ? ' pessoa' : ' pessoas') + ' e não deu. Último motivo: ' + motivo + '.';
}

function estadoTeste(est) {
  const l = est.linkTeste;
  if (!l) return null;
  return { nome: l.nome, meu: descreverItem(l.meu.id), dela: descreverItem(l.dela.id), aberto: !!l.aberto, vale: Date.now() - l.t < TESTE_VALE_MS };
}

// O que o Rolimon's mostra da pessoa da vez. null = ainda não conferiu.
function verConferencia(u, quero) {
  const inv = INV[u];
  if (!inv) return null;
  if (inv.erro) return { r: 'erro', texto: 'Não consegui conferir: ' + inv.erro };
  const conta = {};
  for (const id of quero) conta[id] = (conta[id] || 0) + 1;
  const falta = [];
  const preso = [];
  for (const id of Object.keys(conta)) {
    const livres = (inv.livres[id] || []).length;
    if (livres >= conta[id]) continue;
    (livres + (inv.presos[id] || 0) >= conta[id] ? preso : falta).push(descreverItem(id).nome);
  }
  if (falta.length) return { r: 'nao', texto: 'Não tem ' + falta.join(' + ') + ", segundo o Rolimon's" };
  if (preso.length) return { r: 'hold', texto: preso.join(' + ') + ' está em hold' };
  return { r: 'tem', texto: 'Tem o que você quer, fora do hold (' + hora(inv.t) + ')' };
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
    entram: PLANO.entram.map((c) => ({ nome: c.nome, quando: quandoDe(c), of: c.of, pd: c.pd, soDono: c.dono && !c.ms })),
    pedem: PLANO.entram.filter((c) => !c.of).length,
    nPulados: PLANO.pulados.length,
    pulados: PLANO.pulados.slice(0, 100).map((c) => ({ nome: c.nome, motivo: c.nota || MOTIVOS[c.motivo] })),
    semRelacao: PLANO.semRelacao,
    funil: PLANO.funil,
    zerou: PLANO.zerou,
    online: PLANO.online,
    pegouDias: PEGOU_DIAS,
    donosErro: PLANO.donosErro,
    varios: PLANO.quero.length > 1,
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
  s.copias = avisosCopia(est, r.dou);
  s.usaLink = objeto(est.votos.link).r === 'sim' && !!montarLink(est);
  s.pessoa = {
    u: c.u, nome: c.nome, quando: quandoDe(c), anuncio: !!c.ms, soDono: c.dono && !c.ms, of: c.of, pd: c.pd, robux: c.robux, tags: c.tags,
    conf: verConferencia(c.u, r.quero),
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
    teste: estadoTeste(est),
    testeFalha: FALHA_TESTE,
    modo: est.modo,
    enviadas: enviadas24h(est),
    maximo: ENVIADAS_MAX,
    // Quando a mais antiga das últimas 24 h deixa de contar.
    vaga: enviadas24h(est) ? hora(Math.min(...est.enviadas.filter((t) => agora - t < DIA)) + DIA) : null,
    trava: verTrava(est),
    copias: avisosCopia(est, est.dou),
    pausa: pausaAte() ? hora(pausaAte()) : null,
    semOnline: !!est.online && !est.online.com,
    onlines: ONLINE,
    motivosNunca: NUNCA,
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
    nunca: Object.keys(est.nunca).map((u) => ({ u, nome: String(objeto(est.nunca[u]).n || u), motivo: NUNCA[objeto(est.nunca[u]).m] || NUNCA.outro })),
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
    L.push('- ' + TESTES[id] + ': ' + (v ? VOTOS[v.r] + ' (' + diaHora(v.t) + ')' : 'sem resposta'));
  }
  L.push('Última abertura do TT pelo toque no aviso: ' + (est.peloAviso ? diaHora(est.peloAviso) : 'nenhuma'));
  const t = est.tempo;
  const ms = (x) => (x === null ? 'não respondeu em 8 s' : x + ' ms');
  L.push('Montar tela: ' + (t ? 'leve ' + ms(t.leve) + ', pesada (' + t.kb + ' KB) ' + ms(t.pesada) : 'não medido'));
  const o = est.online;
  L.push('Último online: ' + (o ? o.com + ' de ' + o.total + ' donos de ' + o.item + ' vieram com bc_last_online; ' + o.d1 + ' nas últimas 24 h, ' + o.d7 + ' em 7 dias (' + diaHora(o.t) + ')' : 'não testado'));
  const k = est.linkTeste;
  const kv = est.votos.link;
  L.push('Trade já montada: ' + (k && k.aberto ? (kv ? { sim: 'os dois itens marcados', nao: 'nenhum item marcado', lado: 'só um lado marcado' }[kv.r] : 'aberta, sem resposta') +
    ' (aberta em ' + diaHora(k.aberto) + (k.modo === 'dentro' ? ', dentro do TT' : ', no Safari') + ')' : k ? 'preparada, não aberta' : 'não testada'));
  if (k) L.push('  1 item de cada lado, número usado: uaid, endereço: ' + enderecoMontado('ID', ['UAID_MEU'], ['UAID_DELA']));
  if (FALHA_TESTE) L.push('  Último preparo falhou: ' + FALHA_TESTE);
  L.push("Rolimon's: " + (pausaAte() ? 'em pausa até ' + hora(pausaAte()) : 'livre'));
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

// Faz o que a página pediu. Devolve { aviso, ir (tela), abrir (endereço da trade) }.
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
      if (!TESTES[p.id] || !VOTOS[p.r] || (p.r === 'lado' && p.id !== 'link')) return {};
      if (est.votos[p.id] && est.votos[p.id].r === p.r) delete est.votos[p.id];
      else est.votos[p.id] = { r: p.r, t: agora };
      salvar(est);
      return {};

    // Trade já montada: preparar e abrir
    case 'preparar':
      FALHA_TESTE = await prepararTeste(est);
      return {};
    case 'testar': {
      const l = est.linkTeste;
      if (!l) return {};
      if (agora - l.t >= TESTE_VALE_MS) return { aviso: 'Esse teste ficou velho. Prepare outro.' };
      if (!l.aberto) delete est.votos.link; // a resposta passa a ser sobre este teste
      l.aberto = agora;
      l.modo = est.modo;
      salvar(est); // antes de abrir: a pergunta tem de estar lá na volta
      return { abrir: enderecoMontado(l.u, [l.meu.uaid], [l.dela.uaid]) };
    }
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
      if (p.k === 'donos') est.filtros.donos = !est.filtros.donos;
      if (p.k === 'online' && ONLINE.indexOf(Number(p.v)) >= 0) est.filtros.online = Number(p.v);
      if (p.k === 'idade' && IDADES.indexOf(Number(p.v)) >= 0) est.filtros.idade = Number(p.v);
      if (p.k === 'dias' && DIAS.indexOf(Number(p.v)) >= 0) est.filtros.dias = Number(p.v);
      PLANO = null;
      salvar(est);
      return {};
    case 'reler':
      relerTradeHelper(est);
      return { aviso: 'Dados relidos' };

    case 'revisei': {
      const t = verTrava(est);
      if (!t) return {};
      est.revisado = t.ok ? '' : t.chave;
      PLANO = null;
      salvar(est);
      return {};
    }

    // Ensaio
    case 'ensaiar': {
      const antes = est.dou.length;
      relerTradeHelper(est); // anúncios e inventário mais novos que houver no iPhone
      if (est.dou.length < antes) return { aviso: 'Um item seu não está mais livre' };
      if (!est.dou.length || !est.quero.length) return { aviso: 'Escolha os dois lados' };
      const t = verTrava(est); // os valores podem ter mudado agora
      if (t && !t.ok) return { aviso: 'Marque "Revisei" antes' };
      await ensaiar(est);
      return { ir: 'ensaio' };
    }
    case 'comecar':
      if (!PLANO || !PLANO.entram.length) return {};
      est.rodada = {
        ini: agora, dou: PLANO.dou, quero: PLANO.quero, pos: 0, espera: false, sim: 0, nao: 0, pulou: 0, nunca: 0,
        lista: PLANO.entram.map((x) => ({ u: x.u, ms: x.ms, on: x.on, upd: x.upd, dono: x.dono, of: x.of, pd: x.pd, nome: x.nome, da: x.da, pede: x.pede, robux: x.robux, tags: x.tags })),
      };
      PLANO = null;
      salvar(est);
      return { ir: 'rodar' };

    // Rodar
    case 'abrir':
      if (!daVez) return {};
      if (enviadas24h(est) >= ENVIADAS_MAX) return { aviso: 'Chegou em ' + ENVIADAS_MAX + ' nas últimas 24 h' };
      for (const u of Object.keys(est.vistos)) if (!(agora - est.vistos[u].t < DIAS[DIAS.length - 1] * DIA)) delete est.vistos[u];
      est.vistos[c.u] = { t: agora, m: 'abri' };
      R.espera = true;
      salvar(est); // antes de abrir: o iOS pode suspender o Scriptable depois
      // O link montado só é o padrão depois do "Sim" dele no teste.
      return { abrir: (objeto(est.votos.link).r === 'sim' && montarLink(est)) || enderecoTrade(c.u) };
    case 'mandou':
      if (!daVez || !R.espera) return {};
      if (p.r !== 'sim') {
        est.vistos[c.u] = { t: agora, m: p.k === 'semitem' || p.k === 'naoaceita' ? p.k : 'desisti' };
        return seguir('nao');
      }
      est.vistos[c.u] = { t: agora, m: 'mandei' };
      est.enviadas = est.enviadas.filter((t) => agora - t < DIA).concat([agora]);
      est.mandadas = est.mandadas.filter((x) => agora - x.t < OFERTA_DIAS * DIA).concat([{ t: agora, dou: R.dou }]);
      return seguir('sim');
    case 'pular':
      if (!daVez || R.espera) return {};
      if (objeto(verConferencia(c.u, R.quero)).r === 'nao') est.vistos[c.u] = { t: agora, m: 'semitem' };
      return seguir('pulou');
    case 'nunca':
      if (!daVez || R.espera) return {};
      est.nunca[c.u] = { n: c.nome, t: agora, m: NUNCA[p.k] ? p.k : 'outro' };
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

function abrirTrade(url, modo) {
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
  let preparando = false;
  // Na fila: não segura a abertura e termina antes de qualquer botão. Falhou, tenta na próxima.
  let fila = corrigirLembretes(est).catch((e) => anotarErro('corrigir lembretes', e));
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

  // A rede fica fora da fila, para os botões não esperarem por ela; só a resposta entra na fila.
  const conferindo = {};
  function conferir(u) {
    const daVez = () => {
      const c = est.rodada && est.rodada.lista[est.rodada.pos];
      return !fechada && !!c && String(c.u) === u;
    };
    if (conferindo[u] || !daVez()) return;
    conferindo[u] = true;
    conferirPessoa(u, daVez).then(() => {
      delete conferindo[u];
      fila = fila.then(async () => rodarNaPagina('receber', await montarEstado(est))).catch((e) => anotarErro('conferir', e));
    });
  }

  wv.shouldAllowRequest = (req) => {
    const url = (req && req.url) || '';
    if (url.indexOf(PONTE) !== 0) return true;
    const p = lerPedido(url);
    if (p.t === ultimo) return false; // o mesmo pedido duas vezes
    ultimo = p.t;
    if (p.acao === 'conferir') {
      conferir(p.u);
      return false;
    }
    const preparar = p.acao === 'preparar';
    if (preparar && preparando) return false; // toque duplo não consulta mais pessoas
    if (preparar) preparando = true;
    fila = fila.then(() => responder(p)).catch((e) => anotarErro('tela', e)).then(() => { if (preparar) preparando = false; });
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

.mont{background:var(--laranja)}
.mont>div>h2{font-size:28px;font-weight:900;line-height:1;letter-spacing:-.03em}
.mont>button{min-height:56px;border-radius:18px;font-size:18px}
.par{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:8px}
.par div{display:flex;flex-direction:column;gap:4px;min-width:0;padding:12px;border-radius:16px;background:#000;color:var(--luz)}
.par .ft{width:64px;height:64px}
.par .nm{font-size:15px;font-weight:800;overflow-wrap:anywhere}
.par .mini{overflow-wrap:anywhere}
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

.trava{display:flex;flex-direction:column;gap:8px;padding:14px;border-radius:20px;border:2px solid var(--laranja)}
.funil{display:flex;flex-direction:column;gap:6px}
.funil div{position:relative;display:flex;align-items:center;gap:10px;min-height:44px;padding:0 14px;border-radius:14px;background:var(--carvao);overflow:hidden}
.funil i{position:absolute;top:0;left:0;bottom:0;background:#23513f}
.funil div:last-child i{background:#2f8a65}
.funil b,.funil span{position:relative}
.funil b{min-width:48px;font-size:22px;font-weight:900}
.conf{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-top:10px;padding:10px 14px;border-radius:14px;background:var(--grafite);color:var(--cinza)}
.conf button{flex:none;background:var(--risco)}
.conf.tem{color:var(--menta)}.conf.nao,.conf.hold{color:var(--laranja)}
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
  var ocupado = 0; // até quando (ms) espera a resposta de um pedido
  var pedida = 0; // última pessoa que mandou conferir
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
    return '<div class="voto"><span class="mini">' + (sobre || 'Funcionou?') + '</span><div>' + b('sim', 'Sim', 'Funcionou') + b('nao', 'Não', 'Não funcionou') +
      (id === 'link' ? b('lado', 'Só um lado', 'Só um lado') : '') + '</div></div>';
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
        '<li>Segure o widget, Editar Widget, e em Script escolha o script do Trade Test.</li></ol>' +
        '<h2>Automação</h2><ol><li>No app Atalhos: Automação, +, Hora do Dia.</li>' +
        '<li>Escolha o horário, Diariamente e Executar Imediatamente.</li>' +
        '<li>Adicione a ação Run Script, do Scriptable, e escolha o script do Trade Test.</li>' +
        '<li>Desligue Abrir ao Executar e Mostrar ao Executar.</li>' +
        '<li>Para testar na hora, toque em ▶ e veja se Atalhos soma 1.</li></ol>' +
        '<p>Cada automação roda uma vez por dia, no horário dela. Se o horário de hoje já passou, só roda amanhã. Para testar de 15 em 15 min, crie uma para cada horário. Quatro seguidas já bastam.</p></div>' : '') +
      voto('pulso');
  }
  function tMontada() {
    var t = S.teste;
    var h = '<div><h2>Trade já montada</h2>';
    var falha = S.testeFalha ? '<p>' + e(S.testeFalha) + '</p>' : '';
    if (!t || (!t.vale && !t.aberto)) {
      return h + '<p style="margin-top:6px">O Roblox abre com os itens já marcados? Teste em 2 toques.</p></div>' + falha +
        '<button type="button" data-a="preparar">Preparar teste</button>';
    }
    return h + '</div><div class="par"><div>' + foto(t.meu) + '<span class="mini cinza">Seu item</span><span class="nm">' + e(t.meu.nome) + '</span></div>' +
      '<div>' + foto(t.dela) + '<span class="mini cinza">Item de ' + e(t.nome) + '</span><span class="nm">' + e(t.dela.nome) + '</span></div></div>' +
      (t.vale ? '<p>Veja se ' + e(t.meu.nome) + ' e ' + e(t.dela.nome) + ' já aparecem marcados. <b>Não envie.</b></p>' +
        '<button type="button" data-a="testar">' + (t.aberto ? 'Abrir de novo' : 'Abrir no Roblox') + '</button>' : '') +
      (t.aberto ? voto('link', 'Os dois itens já estavam marcados?') : '') + falha +
      '<button type="button" data-a="preparar">Preparar outro</button>';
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
        : '<p class="mini">Avisa a cada 15 min. O toque abre a criação do anúncio.</p>') +
      '<div class="hs"><button type="button" data-a="lembrar" data-h="2" aria-label="Lembrar por 2 horas">2 h</button>' +
      '<button type="button" data-a="lembrar" data-h="4" aria-label="Lembrar por 4 horas">4 h</button></div>' +
      (l ? '<button type="button" data-a="cancelar">Cancelar</button>' : '') + voto('lembrete');
  }
  function tContador() {
    var s = '';
    for (var k = 0; k < S.maximo; k++) s += '<i' + (k < S.enviadas ? ' class="on"' : '') + '></i>';
    return '<h2>Enviadas em 24&nbsp;h</h2><b>' + S.enviadas + '</b><div class="pontos" aria-hidden="true">' + s + '</div>' +
      (S.vaga ? '<p class="mini">Próxima vaga volta às ' + S.vaga + '.</p>' : '') +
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
      um('abresafari', 'Toque abre o Safari', 'O toque deve abrir a criação do trade ad.', 'Mandar em 10 s');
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
  function avisos(l) {
    return l.map(function (x) { return '<p class="mini risco">' + e(x) + '</p>'; }).join('');
  }
  function tMontar() {
    var h = cab('Montar trade', 'inicio') + '<div class="passos"><ol><li>Você escolhe os itens dos dois lados.</li>' +
      '<li>O TT faz uma fila de quem pode querer.</li><li>' +
      (S.votos.link === 'sim' ? 'Ele abre a trade de cada pessoa já montada. Você confere e envia.'
        : 'Ele abre a trade vazia de cada pessoa. Você marca os itens e envia.') + '</li></ol></div>';
    if (S.falta === 'tudo') return h + vazio('Abra o Trade Helper primeiro', 'O TT usa os itens e anúncios que ele guarda. Depois volte e releia.') + RELER;
    var T = S.trade;
    var F = S.filtros;
    var pronto = T.dou.itens.length && T.quero.itens.length;
    h += '<div class="lados">' + ladoMontar('dou', 'Você dá', T.dou) + ladoMontar('quero', 'Você quer', T.quero) + '</div>' +
      '<div class="dif">' + dif(T.pct) + '</div>' +
      (T.dou.itens.length || T.quero.itens.length ? '<p class="mini cinza">Toque num item para tirar. Sem value, conta o RAP.</p>' : '') +
      avisos(S.copias) +
      (S.trava ? '<div class="trava"><h2>Trade ruim para você</h2>' + avisos(S.trava.motivos) +
        '<button type="button" class="chave' + (S.trava.ok ? ' on' : '') + '" data-a="revisei" aria-pressed="' + S.trava.ok + '">' + (S.trava.ok ? '✓ Revisei' : 'Revisei, quero assim mesmo') + '</button></div>' : '') +
      '<button type="button" class="chave' + (F.donos ? ' on' : '') + '" data-a="filtro" data-k="donos" aria-pressed="' + F.donos + '">' + (F.donos ? '✓ ' : '') + 'Buscar donos do item no Rolimon\'s</button>' +
      (F.donos ? '<div><h3>Dono online há até</h3>' + seg('online', S.onlines, F.online, function (v) { return !v ? 'tanto faz' : v === 1 ? '1 dia' : v + ' dias'; }) +
        (S.semOnline ? '<p class="mini cinza" style="margin-top:6px">Na última busca o Rolimon\'s não disse quem esteve online. Vale quem pegou o item há pouco.</p>' : '') + '</div>' : '') +
      (F.donos && S.pausa ? '<p class="mini risco">Rolimon\'s em pausa até ' + S.pausa + '. Até lá, só anúncios e donos já guardados.</p>' : '') +
      '<div><h3>Anúncio de até</h3>' + seg('idade', S.idades, F.idade, function (v) { return v < 60 ? v + ' min' : v / 60 + ' h'; }) + '</div>' +
      '<div><h3>Pular quem abri nos últimos</h3>' + seg('dias', S.dias, F.dias, function (v) { return v === 1 ? '1 dia' : v + ' dias'; }) + '</div>' +
      '<button type="button" class="chave' + (F.ambos ? ' on' : '') + '" data-a="filtro" data-k="ambos" aria-pressed="' + F.ambos + '">' + (F.ambos ? '✓ ' : '') + 'Só quem combina dos dois lados</button>';
    if (S.falta === 'anuncios') h += '<p class="mini risco">Sem anúncios guardados. Abra a aba Anúncios no Trade Helper e releia.</p>';
    h += '<button type="button" class="grande" data-a="ensaiar"' + (pronto && (!S.trava || S.trava.ok) ? '' : ' disabled') + '>Ver ensaio</button>' + RELER;
    if (S.nunca.length) {
      var ab = !!abertos.nunca;
      h += '<button type="button" data-abre="nunca" aria-expanded="' + ab + '">' + (ab ? 'Fechar lista' : 'Lista do nunca mais (' + S.nunca.length + ')') + '</button>' +
        (ab ? '<ul class="lista">' + S.nunca.map(function (x) {
          return '<li><span>' + e(x.nome) + '<span class="mini cinza">, ' + x.motivo + '</span></span><button type="button" data-a="desfazer" data-u="' + e(x.u) + '">Desfazer</button></li>';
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
    return c.of && c.pd ? 'combina dos dois lados' : c.soDono ? 'dono do item' : c.of ? 'oferece o que você quer' : 'pede o que você dá';
  }
  function tEnsaio() {
    var E = S.ensaio;
    var h = cab('Ensaio', 'montar');
    if (!E) return h + vazio('O ensaio mudou', 'Volte e toque em Ver ensaio.');
    var r = S.rodada;
    var o = E.online;
    // Cada etapa encolhe conforme os filtros cortam.
    h += '<div class="funil">' + E.funil.map(function (x) {
      var larg = E.funil[0][1] ? x[1] / E.funil[0][1] * 100 : 0;
      return '<div><i style="width:' + larg.toFixed(1) + '%"></i><b>' + num(x[1]) + '</b><span>' + x[0] + '</span></div>';
    }).join('') + '</div>' +
      (E.donosErro ? '<p class="mini risco">Donos ficaram de fora: ' + e(E.donosErro) + '.</p>' : '') +
      (o ? '<p class="mini cinza">' + num(o.total) + (o.total === 1 ? ' dono Premium de ' : ' donos Premium de ') + e(o.item) + '. ' +
        (o.com ? num(o.com) + ' com último online: ' + num(o.d1) + ' em 24 h, ' + num(o.d7) + ' em 7 dias.'
          : 'O último online não veio. Valeu quem pegou o item há até ' + E.pegouDias + ' dias, o que não diz se a pessoa está online.') +
        (E.varios ? ' Os outros itens que você quer são conferidos na vez de cada um.' : '') + '</p>' : '');
    if (E.n) {
      h += '<p class="mini cinza">A pessoa pode já ter trocado o item. O TT confere na vez dela.' + (E.pedem ? ' Quem só pede pode nem ter o que você quer.' : '') + '</p>' +
        '<button type="button" class="grande" data-a="comecar">Começar</button>' +
        (r && r.pos < r.total ? '<p class="mini risco">Substitui a fila que parou em ' + (r.pos + 1) + ' de ' + r.total + '.</p>' : '') +
        '<h3>Quem entra</h3><ul class="lista">' + E.entram.map(function (c) {
          return '<li><span>' + e(c.nome) + '</span><span class="mini ' + (c.of ? 'verde' : 'cinza') + '">' + grupo(c) + ', ' + c.quando + '</span></li>';
        }).join('') + '</ul>';
    } else h += vazio('Ninguém entrou', e(E.zerou || ''));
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
      '<div><div class="quem">' + e(p.nome) + '</div><div class="sub"><span class="' + (p.of ? 'verde' : 'risco') + '">' + grupo(p) + '</span><span class="cinza">' + p.quando + '</span></div>' +
      '<div class="conf ' + (p.conf ? p.conf.r : '') + '"><span>' + (p.conf ? e(p.conf.texto) : r.espera ? 'Ainda não conferi o item' : 'Conferindo se ainda tem o item…') + '</span>' +
      (p.conf && p.conf.r === 'erro' ? '<button type="button" data-a="conferir"' + u + '>De novo</button>' : '') + '</div></div>' +
      '<div class="resumo"><div><span class="mini cinza">Você dá</span><div>' + nomes(r.trade.dou) + '</div></div>' +
      '<div><span class="mini cinza">Você quer</span><div>' + nomes(r.trade.quero) + '</div></div>' +
      '<div class="linha"><span>' + num(r.trade.dou.value) + ' por ' + num(r.trade.quero.value) + '</span><b class="' + (r.trade.pct < -0.049 ? 'risco' : 'verde') + '">' + pct(r.trade.pct) + '</b></div>' +
      (r.semItem ? '<p class="risco">Um item seu não está mais livre.</p>' : '') + avisos(r.copias) +
      '<button type="button" data-a="resumo" style="background:var(--risco)">Copiar resumo</button></div>' +
      (!p.anuncio ? '' : '<div class="lados"><div class="lado"><h3>No anúncio, dá</h3>' + (p.da.map(item).join('') || '<p class="mini cinza">nenhum item</p>') +
      (p.robux ? '<div class="it"><span class="ft">R$</span><div><span class="nm">Robux</span><small>' + num(p.robux) + '</small></div></div>' : '') + '</div>' +
      '<div class="lado"><h3>No anúncio, pede</h3>' + (p.pede.map(item).join('') || (p.tags.length ? '' : '<p class="mini cinza">nenhum item</p>')) +
      (p.tags.length ? '<p class="mini cinza">' + e(p.tags.join(', ')) + '</p>' : '') + '</div></div>' +
      '<p class="mini cinza">É a oferta do anúncio, não prova de que a pessoa ainda tem o item.</p>') +
      '<div><h3>Abrir a trade</h3><div class="seg">' + [['safari', 'No Safari'], ['dentro', 'Dentro do TT']].map(function (m) {
        return '<button type="button" data-a="modo" data-m="' + m[0] + '" aria-pressed="' + (S.modo === m[0]) + '"' + (S.modo === m[0] ? ' class="on"' : '') + '>' + m[1] + '</button>';
      }).join('') + '</div></div>' +
      voto(S.modo, 'Abriu a página de trade da pessoa?') +
      (abertos.encerrar ? '<div class="dupla"><button type="button" data-a="encerrar">Encerrar e perder o lugar</button><button type="button" data-abre="encerrar">Manter</button></div>'
        : '<button type="button" data-abre="encerrar">Encerrar fila</button>');
    // Botões presos embaixo: não mudam de lugar entre uma pessoa e outra.
    if (abertos.porque) {
      // Motivo do "Não" ou do "Nunca mais": fica na memória da pessoa.
      var opcoes = r.espera ? [['semitem', 'Não tem mais'], ['naoaceita', 'Não aceita trade'], ['desisti', 'Desisti']]
        : Object.keys(S.motivosNunca).map(function (k) { return [k, k === 'outro' ? 'Outro motivo' : S.motivosNunca[k].charAt(0).toUpperCase() + S.motivosNunca[k].slice(1)]; });
      return h + '<div class="pe"><h3>' + (r.espera ? 'Por que não?' : 'Nunca mais, por quê?') + '</h3><div class="dupla">' + opcoes.map(function (x) {
        return '<button type="button" data-a="' + (r.espera ? 'mandou' : 'nunca') + '" data-r="nao" data-k="' + x[0] + '"' + u + '>' + x[1] + '</button>';
      }).join('') + '</div><button type="button" data-abre="porque">Voltar</button></div>';
    }
    return h + '<div class="pe">' + (r.espera
      ? '<h3>Mandou?</h3><div class="dupla"><button type="button" class="grande" data-a="mandou" data-r="sim"' + u + '>Sim</button><button type="button" class="grande" style="background:var(--luz)" data-abre="porque">Não</button></div>' +
        '<button type="button" data-a="abrir"' + u + (cheio ? ' disabled' : '') + '>Abrir de novo</button>'
      : '<button type="button" class="grande" data-a="abrir"' + u + (cheio ? ' disabled' : '') + '>' + (cheio ? 'Próxima vaga às ' + S.vaga : r.usaLink ? 'Abrir trade montada' : 'Abrir trade') + '</button>' +
        '<div class="dupla"><button type="button" data-a="pular"' + u + '>Pular</button><button type="button" data-abre="porque">Nunca mais</button></div>') + '</div>';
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
    por('montada', tMontada());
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
    // Chegou a vez de alguém: 1 pedido para ver se ainda tem o item (sem repetir após erro).
    var p = tela === 'rodar' && S.rodada && S.rodada.pessoa;
    if (p && !p.conf && !S.rodada.espera && pedida !== p.u) {
      pedida = p.u;
      pedir('conferir', { u: p.u });
    }
  }
  function ir(nova) {
    if (nova === tela) return;
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    $('t-' + tela).classList.remove('on');
    tela = nova;
    if (nova === 'escolher') $('busca').value = '';
    abertos.encerrar = abertos.porque = false;
    pedida = 0; // fila nova pode começar pela mesma pessoa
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
    // O ensaio demora (rede): se ele já saiu de Montar, não puxa de volta.
    if (S.ir && (S.ir !== 'ensaio' || tela === 'montar')) ir(S.ir);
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
    var destino = b.getAttribute('data-ir');
    if (destino) {
      if (destino === 'escolher') lado = b.getAttribute('data-lado');
      ir(destino);
      return;
    }
    var acao = b.getAttribute('data-a');
    // Um pedido por vez; se a resposta não vier, libera (os que usam a rede ou medem demoram mais).
    if (!acao || Date.now() < ocupado) return;
    ocupado = Date.now() + (acao === 'preparar' ? 75000 : acao === 'ensaiar' || acao === 'medir' ? 40000 : 5000);
    abertos.porque = false;
    var espera = { medir: ['Medindo…', 'velocidade'], ensaiar: ['Buscando…', 'montar'], preparar: ['Procurando alguém…', 'montada'], conferir: ['…', 'rodar'] }[acao];
    if (espera) {
      b.textContent = espera[0];
      feito[espera[1]] = null; // redesenha mesmo se o resultado for igual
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
      bloco('montada', 'larga cor mont') + bloco('mass', 'larga cor mass') + bloco('pulso', 'larga escura') + bloco('lembrete', 'cor lemb') + bloco('contador', 'cor cont') +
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
