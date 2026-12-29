// Trade Test (TT): laboratório separado do Trade Helper. Carregado por tt/colar.js.
// Só lê os arquivos do Trade Helper; tudo que grava fica em Library/trade-test/.
// Não envia trade e não usa senha, cookie nem token do Roblox. Só publica anúncio com o toque dele;
// a verificação do Rolimon's fica no Keychain e só vai para api.rolimons.com.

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
const LADOS = ['dou', 'quero', 'adDou', 'adQuero']; // Mass Send e trade ad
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
// Só os testes desta rodada. O voto não tira nada da tela: isso só muda numa rodada nova.
const RODADA = '4';
const TESTES = {
  frase: "Rolimon's aceitou a frase",
  anuncio: 'Anúncio apareceu no site',
  marcar: 'Itens marcados na página da trade',
  cacador: 'Caçador roda com o iPhone bloqueado',
};
const CONFIRMADOS = 'segundo plano, lembrete de 15 em 15 min, aviso com botões, aviso com o iPhone bloqueado, toque no aviso abre o TT, toque no aviso abre o Safari, ' +
  'Safari abre a página de trade, Dentro do TT abre a página de trade, automação com o iPhone bloqueado, último online dos donos, link montado: não com o número do Rolimon\'s';
const VOTOS = { sim: 'Funcionou', nao: 'Não funcionou', lado: 'Só um lado' }; // 'lado' só no marcar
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
    const novo = { t: Date.now(), o: onde, m: limparTexto((e && e.message) || e).slice(0, 300) };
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
  const lt = objeto(d.linkTeste);
  return {
    votos: objeto(d.votos), // teste -> { r (VOTOS), t }; os de rodadas velhas ficam, mas não contam
    cacar: d.cacar === true, // caçar overpay em cada execução do Atalhos
    vistos: objeto(d.vistos), // userId -> { t, m (VISTO; sem m = abri) }
    nunca: objeto(d.nunca), // userId -> { n: nome, t, m (NUNCA) }
    enviadas: lista(d.enviadas).filter((t) => t > 0), // ms de cada "Sim" em "Mandou?"
    mandadas: lista(d.mandadas).filter((x) => x && Array.isArray(x.dou)), // { t, dou }: para o aviso de cópia repetida
    revisado: String(d.revisado || ''), // a trade ruim em que ele marcou "Revisei"
    online: d.online || null, // teste do último online: { t, item, total, com, d1, d7 }
    // Teste de marcar os itens: { t, u, nome, meu: { id }, dela: { id }, aberto (ms ou 0) }.
    linkTeste: lt.u && lt.meu && lt.dela ? lt : null,
    // Trade ad pelo TT: até 4 itens dele; pedidos e tags dividem as 4 vagas do outro lado.
    adDou: lista(d.adDou).map(String).slice(0, LADO_MAX),
    adQuero: lista(d.adQuero).map(String).slice(0, LADO_MAX),
    adTags: lista(d.adTags).filter((t) => TAGS[t]).slice(0, LADO_MAX),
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

// ---------- Rede: só o Rolimon's, um pedido por vez ----------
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
// info (opcional) recebe { status, kb, ms } do que veio, mesmo quando dá erro.
function pedirRede(url, segundos, aindaVale, info) {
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
      texto = null;
    }
    if (info) info.ms = Date.now() - ultimoPedido;
    if (texto === null || texto === undefined) throw new Error(SEM_INTERNET);
    const status = r.response ? r.response.statusCode : 0;
    if (info) Object.assign(info, { status, kb: Math.round(texto.length / 1024) });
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
let TH = { falta: 'tudo', salvoEm: 0, eu: 0, meus: {}, uaids: {}, catalogo: {}, anuncios: [], alvos: [], fotos: {} };
let PLANO = null; // o ensaio que está na tela; "Começar" usa exatamente ele

function lerTradeHelper() {
  const r = { falta: 'tudo', salvoEm: 0, eu: 0, meus: {}, uaids: {}, catalogo: {}, anuncios: [], alvos: [], fotos: {} };
  const dir = dirTH();
  if (!fm.fileExists(dir)) return r;
  r.eu = Number(objeto(lerArquivo(dir, 'ajustes')).userId) || 0;
  const cat = objeto(lerArquivo(dir, 'cache_catalogo'));
  r.catalogo = objeto(objeto(cat.dados).items);
  r.fotos = objeto(lerArquivo(dir, 'miniaturas'));
  if (!r.eu || !Object.keys(r.catalogo).length) return r;

  // Cópias livres (fora do hold) de cada item meu: { assetId: quantidade }.
  const salvoRolimons = objeto(lerArquivo(dir, 'cache_jogador_' + r.eu));
  const rolimons = objeto(salvoRolimons.dados);
  const salvoRoblox = objeto(lerArquivo(dir, 'cache_inventario_' + r.eu));
  // Hora do dado mais velho entre os values e o inventário usado.
  r.salvoEm = Math.min(Number(cat.salvoEm) || 0, Number((rolimons.assets ? salvoRolimons : salvoRoblox).salvoEm) || 0);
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
  for (const lado of ['dou', 'adDou']) {
    const usados = {};
    est[lado] = est[lado].filter((id) => {
      usados[id] = (usados[id] || 0) + 1;
      return usados[id] <= (TH.meus[id] || 0);
    });
  }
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
  // Quem tem o item primeiro; entre eles, quem apareceu nas últimas 24 h (online ou anúncio).
  const em24h = (c) => (agora - Math.max(c.on, c.ms) < DIA ? 1 : 0);
  const servem = todos.filter((c) => !c.motivo).sort((a, b) => b.of - a.of || em24h(b) - em24h(a) || b.ativo - a.ativo);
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

function resumoOnline(id, g) {
  const ha = (dias) => g.donos.filter((d) => d[2] && Date.now() - d[2] <= dias * DIA).length;
  return { t: g.em, item: descreverItem(id).nome, total: g.donos.length, com: g.donos.filter((d) => d[2]).length, d1: ha(1), d7: ha(7) };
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
      est.online = resumoOnline(id, g);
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

const enderecoTrade = (u) => 'https://www.roblox.com/users/' + u + '/trade';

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
      est.linkTeste = { t: Date.now(), u, nome: String(ad[3] || 'Usuário ' + u), meu: { id: meu.id }, dela: { id: item.id }, aberto: 0 };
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
  const m = ler('marcar');
  return {
    nome: l.nome, meu: descreverItem(l.meu.id), dela: descreverItem(l.dela.id), aberto: !!l.aberto, vale: Date.now() - l.t < TESTE_VALE_MS,
    marca: l.aberto && m && m.t >= l.aberto ? linhaMarca(m) : null,
  };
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

// ---------- 5. Caçador, fôlego e sondas ----------
// Cada um tem o próprio arquivo: a automação nunca grava o estado, que é da tela.
const URL_LISTA = 'https://api.rolimons.com/tradeads/v1/getrecentads';
const CACA_ENTRE_MS = MIN; // duas execuções juntas: a segunda não pede nada
const CACA_PCT = 8;
const CACA_VALUE = 300;
const CACA_FREIO = 1.75; // oferta boa demais: value errado ou golpe
const CACA_AVISOS_DIA = 5;
const CACA_IDADE_MS = HORA;
const CACA_DADOS_MS = DIA; // values e inventário mais velhos que isto não geram aviso
const CACA_REPETE_MS = 7 * DIA;
const SILENCIO = [0, 8]; // SILENCIO_INICIO_H e SILENCIO_FIM_H do Trade Helper
const FOLEGO_PASSO_MS = 20000;
const FOLEGO_MAX_MS = 30 * MIN;
const FOLEGO_PAUSA_MS = MIN; // batida mais atrasada que isto: o iOS congelou a execução
const ANDANDO = {}; // o que roda por fora da fila da tela: { cacarAgora, sondar }

// Lê, muda e grava sem esperar nada no meio: outra execução não entra entre os passos.
function mudar(nome, fn) {
  const d = objeto(ler(nome));
  const r = fn(d);
  gravar(nome, d);
  return r;
}

// Linha da API -> { id, ms, u, nome, da, robux, pede, tags } ou null se vier em outro formato.
function lerAnuncio(x) {
  const a = Array.isArray(x) ? x : x && typeof x === 'object'
    ? [x.id != null ? x.id : x.ad_id, x.created, x.user_id != null ? x.user_id : x.userId, x.username, x.offer, x.request] : [];
  const of = a[4];
  const pd = a[5];
  if (a[0] == null || !of || typeof of !== 'object' || !pd || typeof pd !== 'object') return null;
  const ids = (l) => lista(l).map((i) => String(i && typeof i === 'object' ? i.id || i.assetId : i));
  const da = ids(of.items);
  const pede = ids(pd.items);
  if (!da.concat(pede).every((i) => /^\d+$/.test(i))) return null;
  return { id: String(a[0]), ms: msDe(a[1]), u: Number(a[2]) || 0, nome: String(a[3] || ''), da, robux: Math.max(Math.floor(Number(of.robux) || 0), 0), pede, tags: lista(pd.tags) };
}

// Os anúncios que pagam a mais por itens livres dele, do maior ganho (%) para o menor.
function acharOverpay(ads, nunca) {
  const livres = [];
  for (const id of Object.keys(TH.meus)) for (let k = 0; k < TH.meus[id]; k++) livres.push(id);
  const r = { bons: [], tag: 0, freio: 0 };
  for (const ad of ads) {
    if (!ad.u || ad.u === TH.eu || nunca[ad.u] || !ad.pede.length || !ad.da.length) continue;
    if (quantosTem(livres, ad.pede) < ad.pede.length) continue;
    // Uma tag junto do item pede algo a mais: a conta exata não vale.
    if (ad.tags.length) {
      r.tag++;
      continue;
    }
    const dou = ad.pede.map(descreverItem);
    const rec = ad.da.map(descreverItem);
    if (dou.concat(rec).some((i) => !(valorDe(i) > 0)) || rec.some((i) => i.projected)) continue;
    const d = dou.reduce((s, i) => s + valorDe(i), 0);
    const v = rec.reduce((s, i) => s + valorDe(i), 0) + ad.robux * 0.7; // o Roblox fica com 30% dos Robux
    const pct = ((v - d) / d) * 100;
    if (pct < CACA_PCT || v - d < CACA_VALUE) continue;
    if (v > d * CACA_FREIO) {
      r.freio++;
      continue;
    }
    const nomes = (l) => l.map((i) => i.nome).join(' + ');
    r.bons.push({
      u: ad.u, nome: ad.nome, ms: ad.ms, id: ad.id, pct,
      chave: ad.u + '|' + ad.da.slice().sort().join() + '|' + ad.robux + '|' + ad.pede.slice().sort().join(),
      ganho: '+' + fmtNum(v - d) + ' (' + textoPct(pct) + ')',
      troca: 'Dá ' + nomes(dou) + '. Recebe ' + nomes(rec) + (ad.robux ? ' + ' + fmtNum(ad.robux) + ' Robux' : '') + '.',
    });
  }
  r.bons.sort((a, b) => b.pct - a.pct);
  return r;
}

// Uma caçada: 1 pedido, no máximo 1 aviso. o = 'a' (Atalhos) ou 'b' (botão). Devolve o texto do toast.
async function cacar(o, nunca) {
  const t = Date.now();
  // A linha entra antes da rede: se o iOS matar no meio, a etapa mostra onde parou.
  const vez = mudar('cacador', (d) => {
    d.hist = lista(d.hist);
    const u = d.hist[d.hist.length - 1];
    if (u && Math.abs(t - u.t) < CACA_ENTRE_MS) return false;
    d.hist = d.hist.concat([{ t, o, app: config.runsInApp ? 1 : 0, etapa: 'esperando a rede' }]).slice(-60);
    return true;
  });
  if (!vez) return 'Rodou agora há pouco. Espere 1 min.';
  const noHist = (d, x) => Object.assign(lista(d.hist).find((h) => h.t === t) || {}, x);
  const anotar = (x) => mudar('cacador', (d) => { noHist(d, x); });
  const info = {};
  try {
    const texto = await pedirRede(URL_LISTA, 10, null, info); // com a folga, 15 s no total
    anotar({ net: 1, status: info.status, ms: info.ms, etapa: 'lendo a lista' });
    let j;
    try {
      j = JSON.parse(texto);
    } catch (e) {
      throw new Error('a lista veio ilegível');
    }
    if (!j || j.success === false || !Array.isArray(j.trade_ads)) throw new Error('a resposta veio sem a lista de anúncios');
    const ads = j.trade_ads.map(lerAnuncio).filter(Boolean);
    if (j.trade_ads.length && !ads.length) throw new Error('os anúncios vieram em outro formato');
    anotar({ ads: ads.length, etapa: 'lendo os dados do Trade Helper' });
    TH = lerTradeHelper();
    if (TH.falta === 'tudo') throw new Error('sem os seus itens: abra o Trade Helper uma vez');
    const r = acharOverpay(ads, nunca);
    const agora = Date.now();
    const manda = mudar('cacador', (d) => {
      d.vistos = objeto(d.vistos);
      d.avisados = objeto(d.avisados);
      for (const k of Object.keys(d.vistos)) if (!(agora - d.vistos[k] < DIA)) delete d.vistos[k];
      for (const k of Object.keys(d.avisados)) if (!(agora - d.avisados[k] < CACA_REPETE_MS)) delete d.avisados[k];
      const novos = ads.filter((a) => !d.vistos[a.id]).length;
      for (const a of ads) d.vistos[a.id] = agora;
      const hoje = new Date(agora).toDateString();
      if (objeto(d.dia).d !== hoje) d.dia = { d: hoje, n: 0 };
      const h = new Date(agora).getHours();
      const c = r.bons.find((x) => !d.avisados[x.chave] && (!x.ms || agora - x.ms < CACA_IDADE_MS));
      const segura = !c ? (r.bons.length ? 'já avisado' : '') : h >= SILENCIO[0] && h < SILENCIO[1] ? 'silêncio'
        : agora - TH.salvoEm > CACA_DADOS_MS ? 'dados velhos, abra o Trade Helper' : d.dia.n >= CACA_AVISOS_DIA ? 'limite do dia' : '';
      const vai = c && !segura ? c : null;
      if (vai) {
        d.avisados[vai.chave] = agora;
        d.dia.n++;
      }
      const melhor = vai || r.bons[0];
      noHist(d, {
        novos, achados: r.bons.length, tag: r.tag, freio: r.freio, segura, avisos: vai ? 1 : 0,
        melhor: melhor ? melhor.ganho + '. ' + melhor.troca : '', etapa: vai ? 'mandando o aviso' : '',
      });
      return vai;
    });
    if (manda) {
      const n = novoAviso('tt-caca-' + manda.id, manda.ganho + ' de ' + (manda.nome || 'alguém'), manda.troca);
      n.openURL = enderecoTrade(manda.u);
      try {
        await n.schedule();
      } catch (e) {
        // Não saiu: pode tentar de novo na próxima.
        mudar('cacador', (d) => {
          delete objeto(d.avisados)[manda.chave];
          if (d.dia) d.dia.n--;
          noHist(d, { avisos: 0 });
        });
        throw new Error('o aviso não saiu: ' + ((e && e.message) || e));
      }
      anotar({ etapa: '' });
    }
    return manda ? 'Achou e avisou' : r.bons.length ? 'Achou ' + r.bons.length + ', sem aviso novo' : 'Nada bom agora';
  } catch (e) {
    const m = (e && e.message) || String(e);
    anotar({ net: info.status ? 1 : m === SEM_INTERNET ? 0 : null, status: info.status || null, ms: info.ms || null, erro: m.slice(0, 200), etapa: '' });
    return 'Não deu: ' + m;
  }
}

function linhaCaca(h) {
  if (h.etapa) return Date.now() - h.t < MIN ? 'rodando' : 'o iOS parou no meio (' + h.etapa + ')';
  if (h.erro) return h.erro;
  return h.ads + ' anúncios, ' + h.novos + ' novos, ' + h.achados + (h.achados === 1 ? ' achado' : ' achados') +
    (h.avisos ? ', avisou' : h.segura ? ', sem aviso: ' + h.segura : '');
}

// Vivo gravando a hora, sem rede. Desarma antes de começar. false = não estava armado.
async function tomarFolego() {
  const ini = Date.now();
  if (!objeto(ler('folego')).armado) return false;
  mudar('folego', (d) => {
    d.armado = false;
    d.runs = lista(d.runs).concat([{ ini, ult: ini, fim: '' }]).slice(-10);
  });
  const anotar = (x) => mudar('folego', (d) => { Object.assign(lista(d.runs).find((r) => r.ini === ini) || {}, x); });
  let ult = ini;
  while (ult - ini < FOLEGO_MAX_MS) {
    await esperar(FOLEGO_PASSO_MS);
    const agora = Date.now();
    if (agora - ult > FOLEGO_PAUSA_MS) {
      anotar({ fim: 'pausa', volta: agora });
      return true;
    }
    ult = agora;
    anotar({ ult });
  }
  anotar({ fim: 'completa' });
  return true;
}

function linhaFolego(r) {
  return duracao(r.ult - r.ini) + (r.fim === 'completa' ? ', chegou ao fim' : r.fim === 'pausa' ? ', depois o iOS congelou até ' + horaCurta(r.volta)
    : Date.now() - r.ult > FOLEGO_PAUSA_MS ? ', depois o iOS encerrou' : ', ainda rodando');
}

const amostra = (x) => String(JSON.stringify(x)).slice(0, 200);
function lerJson(texto) {
  try {
    return JSON.parse(texto);
  } catch (e) {
    throw new Error('não veio JSON');
  }
}

async function sondarValues(info) {
  const j = lerJson(await pedirRede('https://api.rolimons.com/items/v3/itemdetails', 20, null, info));
  const p = objeto(objeto(j).payload);
  // [id, linha] de lista ou de objeto por id.
  const pares = (x) => (Array.isArray(x) ? x.map((l) => [String(Array.isArray(l) ? l[0] : objeto(l).id || objeto(l).assetId), l]) : Object.keys(objeto(x)).map((id) => [id, x[id]]));
  const assets = pares(p.assets);
  const bundles = pares(p.bundles);
  // Em que campo está o value: o que mais bate com o v2 salvo.
  const conta = {};
  let n = 0;
  for (const [id, l] of assets) {
    const v = Number(lista(TH.catalogo[id])[3]);
    if (!(v > 0) || !l || typeof l !== 'object') continue;
    if (++n > 500) break;
    for (const k of Object.keys(l)) if (Number(l[k]) === v) conta[k] = (conta[k] || 0) + 1;
  }
  n = Math.min(n, 500);
  const campo = Object.keys(conta).sort((a, b) => conta[b] - conta[a])[0];
  return {
    serve: n > 0 && !!campo && conta[campo] >= n * 0.9,
    texto: assets.length || bundles.length
      ? assets.length + ' assets e ' + bundles.length + ' bundles. ' + (n ? 'Value igual ao v2 em ' + (campo ? conta[campo] : 0) + ' de ' + n + (campo ? ' (campo ' + campo + ')' : '') : 'Sem v2 salvo para comparar')
      : 'Sem assets nem bundles. Campos: ' + Object.keys(objeto(j)).join(', ').slice(0, 100),
    amostras: assets.length || bundles.length ? ['asset ' + amostra(assets[0]), 'bundle ' + amostra(bundles[0])] : [amostra(j)],
  };
}

// Vendas ou ofertas: formato sem documentação oficial, então descobre os campos de hora e de item.
async function sondarMercado(url, info) {
  const j = lerJson(await pedirRede(url, 20, null, info));
  let l = [];
  const procurar = (x, nivel) => {
    if (Array.isArray(x)) {
      if (x.length > l.length && x[0] && typeof x[0] === 'object') l = x;
    } else if (x && typeof x === 'object' && nivel < 3) for (const k of Object.keys(x)) procurar(x[k], nivel + 1);
  };
  procurar(j, 0);
  if (!l.length) return { serve: false, texto: 'Sem lista na resposta', amostras: [amostra(j)] };
  const agora = Date.now();
  const linhas = l.filter((x) => x && typeof x === 'object');
  const campos = Object.keys(linhas[0]);
  const quantas = (k, vale) => linhas.filter((x) => vale(x[k])).length;
  const ehHora = (v) => msDe(v) > agora - 60 * DIA && msDe(v) < agora + HORA;
  const ehItem = (v) => (typeof v === 'number' || typeof v === 'string') && Array.isArray(TH.catalogo[v]);
  const cHora = campos.find((k) => quantas(k, ehHora) >= linhas.length * 0.9);
  const cItem = campos.filter((k) => k !== cHora).sort((a, b) => quantas(b, ehItem) - quantas(a, ehItem))[0];
  const ids = {};
  if (cItem !== undefined) for (const x of linhas) if (ehItem(x[cItem])) ids[x[cItem]] = 1;
  const meus = Object.keys(ids).filter((id) => TH.uaids[id]).length;
  const horas = cHora === undefined ? [] : linhas.map((x) => msDe(x[cHora])).filter((t) => t > 0).sort((a, b) => a - b);
  return {
    serve: cHora !== undefined && Object.keys(ids).length > 0,
    texto: linhas.length + ' linhas, ' + Object.keys(ids).length + ' itens diferentes, ' + meus + ' seus. ' +
      (horas.length ? 'Cobre ' + duracao(horas[horas.length - 1] - horas[0]) + ', a mais nova há ' + haQuanto(horas[horas.length - 1]) : 'Sem campo de hora'),
    amostras: [campos.length + ' campos, hora no ' + (cHora === undefined ? '?' : cHora) + ', item no ' + (Object.keys(ids).length ? cItem : '?'), amostra(linhas[0])],
  };
}

// As sondas não oficiais ficam por último: se bloquearem, a outra já rodou.
async function sondar(continua, mostrar) {
  const antes = Number(objeto(ler('sondas')).t) || 0;
  if (Date.now() - antes < HORA) return 'Próxima sondagem às ' + hora(antes + HORA);
  if (pausaAte()) return "Rolimon's em pausa até " + hora(pausaAte());
  const S = [
    ['Values v3', (i) => sondarValues(i)],
    ['Vendas', (i) => sondarMercado('https://api.rolimons.com/market/v1/saleactivity', i)],
    ['Ofertas', (i) => sondarMercado('https://api.rolimons.com/market/v1/dealactivity', i)],
  ];
  const R = { t: Date.now(), lista: S.map((x) => ({ nome: x[0], texto: 'não rodou', serve: false, amostras: [] })) };
  gravar('sondas', R);
  for (let k = 0; k < S.length && continua(); k++) {
    ANDANDO.sondar = k + 1 + ' de ' + S.length;
    mostrar();
    const info = {};
    let x;
    let m = '';
    try {
      x = await S[k][1](info);
    } catch (e) {
      m = (e && e.message) || String(e);
      x = { serve: false, amostras: [], texto: info.status === 401 ? 'pede login' : info.status === 404 ? 'não existe' : m };
    }
    Object.assign(R.lista[k], x, { status: info.status || null, kb: info.kb == null ? null : info.kb, ms: info.ms || null });
    gravar('sondas', R);
    if (m === SEM_INTERNET || pausaAte()) return 'Parou: ' + (m || "Rolimon's em pausa");
  }
  return 'Sondas prontas';
}

function estadoLab(est) {
  const c = objeto(ler('cacador'));
  const f = objeto(ler('folego'));
  const s = objeto(ler('sondas'));
  const hist = lista(c.hist).slice(-6).reverse().map((h) => ({
    hora: horaCurta(h.t), o: h.o === 'a' ? 'Atalhos' : 'botão', texto: linhaCaca(h), melhor: h.melhor || '',
    net: h.net === 1 ? 'internet ok, ' + h.ms + ' ms' : h.net === 0 ? 'sem internet' : '',
  }));
  const r = lista(f.runs).slice(-1)[0];
  const livre = (Number(s.t) || 0) + HORA;
  return {
    caca: { ligado: est.cacar, andando: !!ANDANDO.cacarAgora, hist, hoje: objeto(c.dia).d === new Date().toDateString() ? c.dia.n : 0, max: CACA_AVISOS_DIA },
    folego: { armado: !!f.armado, ultimo: r ? { hora: horaCurta(r.ini), durou: duracao(r.ult - r.ini), texto: linhaFolego(r) } : null },
    sondas: {
      andando: ANDANDO.sondar || null, hora: s.t ? horaCurta(s.t) : null, libera: livre > Date.now() ? hora(livre) : null,
      lista: lista(s.lista).map((x) => ({ nome: x.nome, serve: !!x.serve, texto: x.texto, medida: medidaSonda(x) })),
    },
  };
}
const medidaSonda = (x) => [x.status ? 'HTTP ' + x.status : '', x.kb != null ? x.kb + ' KB' : '', x.ms ? x.ms + ' ms' : ''].filter(Boolean).join(', ');

// Sem nome de outras pessoas.
function relatorioLab(est) {
  const c = objeto(ler('cacador'));
  const L = ['', 'Caçador: ' + (est.cacar ? 'ligado' : 'desligado') + ', regra +' + CACA_PCT + '% e +' + CACA_VALUE + ', freio ' + CACA_FREIO + 'x'];
  const hist = lista(c.hist);
  const soma = (k) => hist.reduce((s, h) => s + (h[k] || 0), 0);
  if (hist.length) {
    L.push('- ' + hist.length + ' execuções: ' + hist.filter((h) => h.net === 1).length + ' com internet, ' + soma('avisos') + ' avisos, ' +
      soma('freio') + ' cortes do freio, ' + soma('tag') + ' cortes por tag');
  }
  for (const h of hist.slice(-30)) {
    L.push('- ' + diaHora(h.t) + ' ' + (h.o === 'a' ? 'Atalhos' : 'botão') + (h.app ? ' (com o app aberto)' : '') + ': ' +
      (h.net === 1 ? 'internet ok, ' + h.ms + ' ms, ' : h.net === 0 ? 'sem internet, ' : '') + (h.ads != null && (h.erro || h.etapa) ? h.ads + ' anúncios, ' : '') + linhaCaca(h) +
      (h.freio ? ', freio ' + h.freio : '') + (h.tag ? ', tag ' + h.tag : '') + (h.melhor ? '. Melhor: ' + h.melhor.slice(0, 200) : ''));
  }
  const f = objeto(ler('folego'));
  L.push('', 'Fôlego: ' + (f.armado ? 'armado, esperando a automação' : lista(f.runs).length ? '' : 'não testado'));
  for (const r of lista(f.runs)) L.push('- ' + diaHora(r.ini) + ': ' + linhaFolego(r));
  const s = objeto(ler('sondas'));
  L.push('', 'Sondas: ' + (s.t ? diaHora(s.t) : 'não rodaram'));
  for (const x of lista(s.lista)) {
    L.push('- ' + x.nome + ': ' + (x.serve ? 'serve' : 'não serve') + (medidaSonda(x) ? ' (' + medidaSonda(x) + ')' : '') + '. ' + x.texto);
    for (const a of lista(x.amostras)) L.push('  ' + String(a).slice(0, 200));
  }
  return L;
}

// ---------- 6. Trade ad pelo TT ----------
// A verificação do Rolimon's vive só no Keychain: daqui ela sai apenas no pedido a URL_API.
const URL_API = 'https://api.rolimons.com/';
const COFRE = typeof Keychain === 'undefined' ? null : Keychain; // o loader não passa o Keychain explicitamente
const COFRE_CHAVE = 'trade-test-rolimons';
const AD_ENTRE_MS = 15 * MIN;
const AD_RAZAO = 5; // o Rolimon's recusa pedido acima de 5x a oferta
const TAGS = { any: 'Qualquer', demand: 'Demanda', rares: 'Raros', upgrade: 'Upgrade', downgrade: 'Downgrade', adds: 'Adds', robux: 'Robux', rap: 'RAP', wishlist: 'Wishlist' };

// { u: dono da verificação, v: valor } ou null.
function lerCofre() {
  try {
    if (!COFRE || !COFRE.contains(COFRE_CHAVE)) return null;
    const a = objeto(JSON.parse(COFRE.get(COFRE_CHAVE)));
    return /^[^;\s]+$/.test(a.v || '') ? a : null;
  } catch (e) {
    return null;
  }
}
function lerAcesso() {
  const a = lerCofre();
  return a && TH.eu && a.u === TH.eu ? a.v : null;
}
function apagarAcesso() {
  if (COFRE && COFRE.contains(COFRE_CHAVE)) COFRE.remove(COFRE_CHAVE);
}

// Todo texto que vai para arquivo, tela ou relatório passa aqui: tira a verificação e qualquer código comprido.
function limparTexto(s) {
  const a = lerCofre();
  let t = String(s);
  if (a) t = t.split(a.v).join('***');
  return t.replace(/_RoliVerification\S*/gi, '***').replace(/[A-Za-z0-9_-]{24,}/g, '***').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
}

// Pedido da conta no Rolimon's. antes() roda colado ao envio. Devolve { status, j, msg, bloqueio, resposta }.
function pedirRoli(caminho, o) {
  const p = filaRede.then(async () => {
    const falta = ENTRE_PEDIDOS_MS - (Date.now() - ultimoPedido);
    if (falta > 0) await esperar(falta);
    const ate = pausaAte();
    if (ate) throw new Error("Rolimon's em pausa até " + hora(ate));
    const r = new Request(URL_API + caminho);
    r.method = o.post ? 'POST' : 'GET';
    r.timeoutInterval = o.segundos;
    const h = { accept: 'application/json' };
    if (o.post) h['content-type'] = 'application/json';
    if (o.acesso) {
      h.Cookie = '_RoliVerification=' + o.acesso;
      r.onRedirect = () => null; // nunca segue para outro endereço com a verificação
    }
    r.headers = h;
    if (o.corpo) r.body = o.corpo;
    if (o.antes) o.antes();
    ultimoPedido = Date.now();
    let texto;
    try {
      texto = await Promise.race([r.loadString(), esperar((o.segundos + 5) * 1000)]);
    } catch (e) {
      texto = null;
    }
    if (texto === null || texto === undefined) throw new Error(SEM_INTERNET);
    const status = r.response ? r.response.statusCode : 0;
    let j = null;
    try {
      j = JSON.parse(texto);
    } catch (e) {
      // página no lugar do JSON
    }
    if (!j || typeof j !== 'object') j = null;
    const desafio = !j && /just a moment|cloudflare|attention required|captcha/i.test(texto.slice(0, 8000));
    const bloqueio = desafio ? 'o site pediu captcha' : status === 429 || status === 503 || (status === 403 && !j) ? 'bloqueio, HTTP ' + status : '';
    if (bloqueio) marcarPausa(bloqueio);
    else if (objeto(ler('bloqueio')).seguidos) gravar('bloqueio', {});
    return { status, j, msg: j ? limparTexto(j.error || j.message || '').slice(0, 160) : '', bloqueio, resposta: r.response };
  });
  filaRede = p.catch(() => null);
  return p;
}
const motivoRoli = (r) => r.bloqueio || r.msg || (r.status >= 500 ? "o Rolimon's falhou, HTTP " + r.status : 'HTTP ' + r.status);
const anotarPasso = (o, ok, status, msg) => mudar('tradead', (d) => { d[o] = { t: Date.now(), ok, status: status || null, msg: limparTexto(msg).slice(0, 160) }; });

// Cada pedido de frase cria outra e a anterior para de valer: só com o toque dele.
async function pegarFrase() {
  if (!TH.eu) return 'Abra o Trade Helper primeiro';
  const eu = TH.eu;
  let r;
  try {
    r = await pedirRoli('auth/v1/getphrase/' + eu, { segundos: 20 });
  } catch (e) {
    anotarPasso('pegar', false, 0, (e && e.message) || e);
    throw e;
  }
  const frase = r.j && r.j.success && typeof r.j.phrase === 'string' ? r.j.phrase.trim().slice(0, 300) : '';
  anotarPasso('pegar', !!frase, r.status, frase ? 'frase recebida' : motivoRoli(r));
  if (!frase) return 'Não deu: ' + motivoRoli(r);
  mudar('tradead', (d) => {
    d.frase = frase;
    d.fraseU = eu;
  });
  return 'Frase pronta';
}

function acessoDaResposta(resposta) {
  const x = resposta || {};
  const c = lista(x.cookies).find((k) => k && k.name === '_RoliVerification');
  let v = c ? String(c.value || '') : '';
  const h = objeto(x.headers);
  for (const k of Object.keys(h)) {
    const m = !v && /^set-cookie$/i.test(k) && /_RoliVerification=([^;,\s]+)/.exec(String(h[k]));
    if (m) v = m[1];
  }
  return /^[^;\s]+$/.test(v) ? v : null;
}

async function verificarFrase() {
  const eu = TH.eu;
  const f = objeto(ler('tradead'));
  if (!COFRE) return 'O TT não alcança o cofre do iPhone';
  if (!f.frase || f.fraseU !== eu) return 'Pegue a frase primeiro';
  let r;
  try {
    r = await pedirRoli('auth/v1/verifyphrase/' + eu, { post: true, segundos: 30 });
  } catch (e) {
    anotarPasso('verificar', false, 0, (e && e.message) || e);
    throw e;
  }
  if (!r.j || !r.j.success) {
    anotarPasso('verificar', false, r.status, motivoRoli(r));
    return 'Não aceitou: ' + motivoRoli(r);
  }
  const v = acessoDaResposta(r.resposta);
  if (!v) {
    anotarPasso('verificar', false, r.status, 'aceitou a frase, mas a resposta veio sem a verificação');
    return "O Rolimon's aceitou, mas não mandou o acesso";
  }
  COFRE.set(COFRE_CHAVE, JSON.stringify({ u: eu, v }));
  mudar('tradead', (d) => {
    delete d.frase;
    delete d.fraseU;
  });
  anotarPasso('verificar', true, r.status, 'frase aceita');
  return 'Conectado. Pode tirar a frase da bio.';
}

// O anúncio que está montado: o que falta (ou '') e a chave que liga a prévia ao Publicar.
function verAnuncio(est) {
  const c = compararLados(est.adDou, est.adQuero);
  const falta = !est.adDou.length ? 'Escolha o que você dá.'
    : !est.adQuero.length && !est.adTags.length ? 'Escolha o que você quer, ou uma tag.'
      : c.quero.value > c.dou.value * AD_RAZAO ? "O Rolimon's só aceita pedir até " + AD_RAZAO + 'x o que você dá.' : '';
  return { trade: c, falta, chave: [est.adDou, est.adQuero, est.adTags].map((l) => l.join()).join('|') };
}

function adLivreEm() {
  const ate = Number(objeto(objeto(ler('tradead')).post).livre) || 0;
  return ate > Date.now() ? ate : 0;
}

// Um anúncio por toque. A trava é gravada antes do envio: se o iOS matar no meio, os 15 min já valem.
async function publicarAnuncio(est, chave) {
  relerTradeHelper(est);
  if (TH.falta === 'tudo') return 'Abra o Trade Helper primeiro';
  const a = verAnuncio(est);
  if (a.falta) return a.falta;
  if (a.chave !== chave) return 'O anúncio mudou. Veja a prévia de novo.';
  if (adLivreEm()) return 'Próximo anúncio às ' + hora(adLivreEm());
  const acesso = lerAcesso();
  if (!acesso) return "Conecte o Rolimon's primeiro";
  const corpo = JSON.stringify({ player_id: TH.eu, offer_item_ids: est.adDou.map(Number), request_item_ids: est.adQuero.map(Number), request_tags: est.adTags });
  let saiu = false;
  const anotar = (x) => mudar('tradead', (d) => { d.post = Object.assign({}, d.post, x); });
  let r;
  try {
    r = await pedirRoli('tradeads/v1/createad', {
      post: true, segundos: 45, acesso, corpo,
      antes: () => {
        const t = Date.now();
        anotar({ t, r: 'enviando', status: null, msg: '', livre: t + AD_ENTRE_MS, dou: est.adDou.length, quero: est.adQuero.length, tags: est.adTags.length });
        saiu = true;
      },
    });
  } catch (e) {
    if (!saiu) throw e;
    anotar({ r: 'talvez', msg: 'sem resposta a tempo' });
    return 'Sem resposta. O anúncio pode ter saído: veja no site.';
  }
  const ok = r.status >= 200 && r.status < 300;
  if (ok && r.j && r.j.success !== false) {
    anotar({ r: 'sim', status: r.status, msg: r.msg });
    return 'Anúncio publicado';
  }
  if (!r.bloqueio && (r.status >= 500 || (ok && !r.j))) {
    anotar({ r: 'talvez', status: r.status, msg: motivoRoli(r) });
    return 'Resposta estranha. O anúncio pode ter saído: veja no site.';
  }
  const venceu = r.status === 401 || /verif|unauthori|not logged|log ?in|session/i.test(r.msg);
  const cedo = r.bloqueio || /cooldown|wait|too (soon|many|fast)|minute/i.test(r.msg);
  if (venceu) apagarAcesso();
  // Recusado de vez: não saiu, então 1 min basta.
  anotar(Object.assign({ r: 'nao', status: r.status, msg: motivoRoli(r) }, cedo ? {} : { livre: Date.now() + MIN }));
  return venceu ? 'O acesso venceu. Pegue uma frase nova.' : 'Não publicou: ' + motivoRoli(r);
}

function linhaPost(p) {
  const extra = (p.status ? ' (HTTP ' + p.status + ')' : '') + (p.msg ? ': ' + p.msg : '');
  if (p.r === 'enviando') return ANDANDO.publicar ? 'publicando' : 'parou no meio, talvez publicado';
  return { sim: 'publicado', nao: 'não publicado', talvez: 'talvez publicado' }[p.r] + extra;
}

function estadoAd(est) {
  const d = objeto(ler('tradead'));
  const a = verAnuncio(est);
  const v = objeto(d.verificar);
  const g = objeto(d.pegar);
  const conectado = !!lerAcesso();
  const falha = conectado ? null : v.t && !v.ok && v.t >= (g.t || 0) ? v : g.t && !g.ok ? g : null;
  return {
    cofre: !!COFRE, eu: !!TH.eu, conectado,
    frase: !conectado && d.fraseU === TH.eu ? d.frase || null : null,
    falha: falha ? falha.msg : null,
    tentou: !!v.t,
    andando: ANDANDO.pegarFrase ? 'frase' : ANDANDO.verificar ? 'verificar' : ANDANDO.publicar ? 'publicar' : null,
    trade: a.trade, tags: est.adTags, todasTags: TAGS, falta: a.falta, chave: a.chave,
    livre: adLivreEm() ? hora(adLivreEm()) : null,
    ultimo: d.post ? { hora: horaCurta(d.post.t), texto: linhaPost(d.post), bom: d.post.r === 'sim' } : null,
  };
}

// Sem a frase e sem a verificação: só passo, status e mensagem curta.
function relatorioAd() {
  const d = objeto(ler('tradead'));
  const passo = (x) => (x ? diaHora(x.t) + ', ' + (x.ok ? 'ok' : 'não deu') + (x.status ? ', HTTP ' + x.status : '') + ', ' + limparTexto(x.msg) : 'não testado');
  const L = ['', "Trade ad pelo TT: " + (lerAcesso() ? 'conectado' : COFRE ? 'sem acesso' : 'o loader não libera o Keychain')];
  L.push('- Pegar a frase: ' + passo(d.pegar), '- Conferir a frase: ' + passo(d.verificar));
  const p = d.post;
  L.push('- Último anúncio: ' + (p ? diaHora(p.t) + ', ' + limparTexto(linhaPost(p)) + '. ' + p.dou + ' itens, ' + p.quero + ' pedidos, ' + p.tags + ' tags' : 'nenhum'));
  return L;
}

// ---------- 7. Marcar os itens na página da trade ----------
// Injetada SÓ em www.roblox.com/users/ID/trade. Toca apenas dentro dos dois painéis de inventário:
// nunca em enviar ou confirmar. Não lê cookie, armazenamento nem texto da conta e não faz pedidos.
function marcarNaPagina(cfg, fim) {
  var certa = location.protocol === 'https:' && location.hostname === 'www.roblox.com' &&
    new RegExp('^(/[a-z]{2}(-[a-z]{2})?)?/users/' + cfg.u + '/trade/?$', 'i').test(location.pathname);
  if (!certa || window.ttMarcando) return fim(JSON.stringify({ r: 'fora' }));
  window.ttMarcando = true;

  function todos(raiz, sel) { return Array.prototype.slice.call(raiz.querySelectorAll(sel)); }
  function paineis() { return todos(document, '.trade-inventory-panel'); }
  function ofertas() { return todos(document, '.trade-request-window-offer'); }
  function cards(k) { return paineis()[k] ? todos(paineis()[k], '.item-card-container') : []; }
  // O id do item do card. null se não houver exatamente um.
  function idDe(el) {
    var ids = {};
    todos(el, 'a[href]').concat(el.matches('a[href]') ? [el] : []).forEach(function (a) {
      var m = /\/(?:catalog|bundles)\/(\d+)(?:[\/?#]|$)/.exec(a.getAttribute('href') || '');
      if (m) ids[m[1]] = 1;
    });
    var l = Object.keys(ids);
    return l.length === 1 ? l[0] : null;
  }
  function naOferta(k) {
    return todos(ofertas()[k] || document.createElement('div'), '.trade-request-item').filter(function (x) {
      return !x.classList.contains('blank-item') && !x.classList.contains('draggable-border') && x.querySelector('img, a[href], .item-name, .item-card-name');
    });
  }
  function preso(card) {
    // "hold" como palavra inteira: "holder" e "placeholder" são outra coisa.
    return [card].concat(todos(card, '[class]')).some(function (x) {
      return /(^|[-_\s])(on-?)?hold([-_\s]|$)|disabled/i.test(x.getAttribute('class') || '');
    });
  }
  function quando(cond, ms, depois) {
    var ini = Date.now();
    (function olhar() {
      var ok = false;
      try { ok = !!cond(); } catch (x) { ok = false; }
      if (ok || Date.now() - ini > ms) return depois(ok);
      setTimeout(olhar, 200);
    })();
  }
  function cara(k) { return cards(k).map(function (c) { return idDe(c) + (c.getAttribute('data-collectibleiteminstanceid') || ''); }).join(); }

  function faixa(texto) {
    var b = document.getElementById('tt-faixa');
    if (!b) {
      b = document.createElement('div');
      b.id = 'tt-faixa';
      b.style.cssText = 'position:fixed;left:12px;right:12px;bottom:90px;z-index:99999;padding:12px 16px;border-radius:16px;background:#7ee0ae;color:#000;font:700 15px -apple-system,sans-serif;text-align:center;pointer-events:none';
      document.body.appendChild(b);
    }
    b.textContent = texto;
  }

  function marcar(k, id, depois) {
    var antes = naOferta(k);
    if (antes.some(function (x) { return idDe(x) === id; })) return depois('ok');
    if (antes.length) return depois('duvida'); // já há outra coisa marcada deste lado
    var paginas = 0;
    var viPreso = false;
    (function procurar() {
      var painel = paineis()[k];
      if (!painel) return depois('naoachou');
      var iguais = cards(k).filter(function (c) { return idDe(c) === id; });
      var card = iguais.filter(function (c) { return !preso(c); })[0];
      if (card) {
        var alvo = card.querySelector('.item-card-thumb-container, .item-card-thumb-container-inner') || card;
        if (!painel.contains(alvo) || idDe(card) !== id) return depois('duvida');
        // Se a foto estiver dentro de um link, marca sem sair da página.
        card.addEventListener('click', function (ev) { ev.preventDefault(); }, { once: true });
        alvo.click();
        // Um toque só: tocar de novo desmarcaria.
        return quando(function () { return naOferta(k).length > antes.length; }, 4000, function (ok) { depois(ok ? 'ok' : 'semconfirmar'); });
      }
      if (iguais.length) viPreso = true;
      var prox = painel.querySelector('.trade-inventory-pager button[aria-label="Next"], .trade-inventory-pager .btn-generic-right-sm, .pager-next:not(.disabled) button');
      if (!prox || prox.disabled || /disabled/i.test(prox.getAttribute('class') || '') || ++paginas > 25) return depois(viPreso ? 'preso' : 'naoachou');
      var era = cara(k);
      prox.click();
      quando(function () { return cards(k).length && cara(k) !== era; }, 5000, function (mudou) {
        if (mudou) procurar();
        else depois(viPreso ? 'preso' : 'naoachou');
      });
    })();
  }

  // Só nomes de tags, classes e atributos, com contagem. Nada de texto, valor de atributo ou id.
  // Os cards trazem o identificador da cópia? Só o nome do atributo e o formato, nunca o valor.
  function copia() {
    var conta = {};
    var cs = todos(document, '.item-card-container');
    cs.forEach(function (card) {
      [card].concat(todos(card, '*')).forEach(function (el) {
        Array.prototype.forEach.call(el.attributes, function (a) {
          if (/^(class|style|href|src|srcset|alt|title)$/.test(a.name) || !/instance|uaid|asset|item|target|(^|-)id$/i.test(a.name)) return;
          var v = String(a.value).trim();
          var f = /^\d+$/.test(v) ? v.length + ' dígitos'
            : /^[0-9a-f]+(-[0-9a-f]+)+$/i.test(v) ? 'letras, números e hífens ' + v.split('-').map(function (p) { return p.length; }).join('-')
              : v ? 'outro texto, ' + v.length + ' caracteres' : 'vazio';
          var c = a.name + ' (' + f + ')';
          conta[c] = (conta[c] || 0) + 1;
        });
      });
    });
    var l = Object.keys(conta);
    return !cs.length ? 'nenhum card na página' : cs.length + ' cards; ' + (l.length ? l.map(function (c) { return conta[c] + 'x ' + c; }).join(', ') : 'nenhum atributo de identificador');
  }
  function estrutura() {
    var conta = {};
    var ordem = [];
    todos(document, '[class*="trade"],[class*="inventory"],[class*="item-card"],[class*="offer"],[class*="pager"]').slice(0, 3000).forEach(function (el) {
      if (el.id === 'tt-faixa') return;
      var attrs = Array.prototype.map.call(el.attributes, function (a) { return a.name; }).filter(function (n) { return n !== 'class' && n !== 'style'; });
      var c = el.tagName.toLowerCase() + '.' + (el.getAttribute('class') || '').trim().split(/\s+/).join('.') + (attrs.length ? '[' + attrs.join(' ') + ']' : '');
      if (!conta[c]) { conta[c] = 0; ordem.push(c); }
      conta[c]++;
    });
    return ('paineis ' + paineis().length + ', ofertas ' + ofertas().length + ', cards ' + cards(0).length + '/' + cards(1).length + ' | ' +
      ordem.map(function (c) { return conta[c] + 'x ' + c; }).join(' ; ')).replace(/\d{4,}/g, '#').slice(0, 1500);
  }
  function terminar(x, texto) {
    faixa(texto);
    fim(JSON.stringify(x));
  }

  faixa('Trade Test: procurando os itens…');
  quando(function () { return paineis().length === 2 && ofertas().length === 2 && cards(0).length && cards(1).length; }, 20000, function (ok) {
    if (!ok) return terminar({ r: 'semlista', copia: copia(), estrutura: estrutura() }, 'Não achei os itens nesta página. Toque em Close para voltar ao TT.');
    // O primeiro painel é o inventário dele; o segundo, o da outra pessoa.
    marcar(0, cfg.meu, function (meu) {
      marcar(1, cfg.dela, function (dela) {
        var os2 = meu === 'ok' && dela === 'ok';
        var x = { r: 'feito', meu: meu, dela: dela, copia: copia() };
        if (!os2) x.estrutura = estrutura();
        terminar(x, os2 ? 'Marquei os 2 itens. Confira antes de qualquer coisa.' : 'Não marquei tudo. Toque em Close para voltar ao TT.');
      });
    });
  });
}

const MARCA_LADO = { ok: 'marcado', duvida: 'não marquei, fiquei em dúvida', naoachou: 'não achei o item', preso: 'item em hold', semconfirmar: 'toquei, mas não vi entrar na oferta' };
// O que voltou da página é dado de fora: só passa o que é conhecido.
function lerMarca(texto) {
  let x = null;
  try {
    x = objeto(JSON.parse(texto));
  } catch (e) {
    return { r: 'semresposta' };
  }
  if (x.r === 'fora') return x;
  const r = { r: x.r === 'feito' || x.r === 'semlista' ? x.r : 'semresposta' };
  if (r.r === 'feito') for (const k of ['meu', 'dela']) r[k] = MARCA_LADO[x[k]] ? x[k] : 'duvida';
  if (typeof x.copia === 'string') r.copia = x.copia.replace(/\d{4,}/g, '#').slice(0, 500);
  if (typeof x.estrutura === 'string') r.estrutura = x.estrutura.replace(/\d{4,}/g, '#').slice(0, 1500);
  return r;
}
function linhaMarca(m) {
  if (m.r === 'feito') return 'Seu item: ' + MARCA_LADO[m.meu] + '. Item da pessoa: ' + MARCA_LADO[m.dela] + '.';
  return {
    semlista: 'A página abriu, mas não achei os inventários.', login: 'Faltou entrar na sua conta do Roblox nessa página.',
    fechou: 'A página foi fechada antes de terminar.', falhou: 'A página do Roblox não abriu.',
  }[m.r] || 'A página não respondeu.';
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
  const votos = {};
  for (const id of Object.keys(TESTES)) if (est.votos[id]) votos[id] = est.votos[id].r;
  return {
    lab: estadoLab(est),
    ad: estadoAd(est),
    aviso: aviso || null,
    ir: ir || null,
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
  L.push('', 'Rodada ' + RODADA + ', ' + Object.keys(TESTES).filter((id) => est.votos[id]).length + ' de ' + Object.keys(TESTES).length + ' respondidos:');
  for (const id of Object.keys(TESTES)) {
    const v = est.votos[id];
    L.push('- ' + TESTES[id] + ': ' + (v ? VOTOS[v.r] + ' (' + diaHora(v.t) + ')' : 'sem resposta'));
  }
  const t = est.tempo;
  L.push('Já confirmados: ' + CONFIRMADOS + (t ? ', tempo de tela (leve ' + t.leve + ' ms, pesada ' + t.pesada + ' ms)' : ''));
  L.push(...relatorioAd());
  const m = ler('marcar');
  L.push('', 'Marcar os itens: ' + (m ? diaHora(m.t) + '. ' + linhaMarca(m) : 'não testado'));
  if (m && m.copia) L.push('  Identificador da cópia nos cards: ' + m.copia);
  if (m && m.estrutura) L.push('  Estrutura: ' + m.estrutura);
  if (FALHA_TESTE) L.push('  Último preparo falhou: ' + FALHA_TESTE);
  L.push(...relatorioLab(est));
  L.push('', 'Medido pelo TT:');
  const o = est.online;
  L.push('Último online: ' + (o ? o.com + ' de ' + o.total + ' donos de ' + o.item + ' vieram com bc_last_online; ' + o.d1 + ' nas últimas 24 h, ' + o.d7 + ' em 7 dias (' + diaHora(o.t) + ')' : 'não testado'));
  L.push("Rolimon's: " + (pausaAte() ? 'em pausa até ' + hora(pausaAte()) + ' (' + limparTexto(objeto(ler('bloqueio')).motivo || 'pausa do Trade Helper') + ')' : 'livre'));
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
      if (!TESTES[p.id] || !VOTOS[p.r] || (p.r === 'lado' && p.id !== 'marcar')) return {};
      if (est.votos[p.id] && est.votos[p.id].r === p.r) delete est.votos[p.id];
      else est.votos[p.id] = { r: p.r, t: agora };
      salvar(est);
      return est.votos[p.id] ? {} : { aviso: 'Resposta apagada' };

    // Trade ad (pegar a frase, conferir e publicar usam a rede: rodam por fora da fila)
    case 'copiarFrase': {
      const f = objeto(ler('tradead')).frase;
      if (!f) return {};
      Pasteboard.copyString(f);
      return { aviso: 'Copiada. Cole na sua bio do Roblox.' };
    }
    case 'apagarAcesso':
      apagarAcesso();
      return { aviso: 'Acesso apagado', ir: 'inicio' };
    case 'tag': {
      if (!TAGS[p.k]) return {};
      const k = est.adTags.indexOf(p.k);
      if (k >= 0) est.adTags.splice(k, 1);
      else if (est.adQuero.length + est.adTags.length >= LADO_MAX) return { aviso: 'São até ' + LADO_MAX + ' entre itens e tags' };
      else est.adTags.push(p.k);
      salvar(est);
      return {};
    }

    // Caçador e fôlego
    case 'ligar':
      est.cacar = !est.cacar;
      salvar(est);
      return {};
    case 'armar':
      mudar('folego', (d) => { d.armado = !d.armado; });
      return {};

    // Marcar os itens: preparar e abrir
    case 'preparar':
      FALHA_TESTE = await prepararTeste(est);
      return {};
    case 'testar': {
      const l = est.linkTeste;
      if (!l) return {};
      if (agora - l.t >= TESTE_VALE_MS) return { aviso: 'Esse teste ficou velho. Prepare outro.' };
      if (!l.aberto) delete est.votos.marcar; // a resposta passa a ser sobre este teste
      l.aberto = agora;
      salvar(est); // antes de abrir: a pergunta tem de estar lá na volta
      return { marcar: { u: String(l.u), meu: String(l.meu.id), dela: String(l.dela.id) } };
    }
    case 'lembrar':
      return { aviso: await agendarLembretes(est, p.h === '4' ? 4 : 2) };
    case 'cancelar':
      await cancelarLembretes(est);
      return { aviso: 'Lembretes cancelados' };
    case 'modo':
      est.modo = p.m === 'dentro' ? 'dentro' : 'safari';
      salvar(est);
      return {};

    // Montar
    case 'por': {
      const lado = LADOS.indexOf(p.lado) >= 0 ? p.lado : 'quero';
      const cheio = est[lado].length + (lado === 'adQuero' ? est.adTags.length : 0) >= LADO_MAX;
      if (cheio) return { aviso: lado === 'adQuero' ? 'São até ' + LADO_MAX + ' entre itens e tags' : 'Já tem ' + LADO_MAX + ' itens' };
      if (!TH.catalogo[p.id] && !TH.meus[p.id]) return {};
      if ((lado === 'dou' || lado === 'adDou') && est[lado].filter((id) => id === p.id).length >= (TH.meus[p.id] || 0)) return { aviso: 'Sem outra cópia livre' };
      est[lado].push(p.id);
      PLANO = null;
      salvar(est);
      return {};
    }
    case 'tirar': {
      const l = est[LADOS.indexOf(p.lado) >= 0 ? p.lado : 'quero'];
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
      return { abrir: enderecoTrade(c.u) };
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
  let fora = null; // na página do Roblox: { u, onde }. Enquanto isso, nenhum dado do TT entra na página.

  async function rodarNaPagina(funcao, dados) {
    if (fechada || !mostrada || fora) return; // nada de evaluateJavaScript antes do present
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
    if (r.marcar && !fora) irParaRoblox(r.marcar).catch((e) => anotarErro('marcar', e)); // fora da fila: espera por ele
  }

  // Onde a página do Roblox está, só pelo endereço pedido. O login não recebe script nenhum.
  function notarLugar(url) {
    const m = /^https:\/\/www\.roblox\.com(\/[^?#]*)/i.exec(url);
    if (!m) return;
    const caminho = m[1].replace(/^\/[a-z]{2}(-[a-z]{2})?(?=\/)/i, '');
    if (/^\/(login|newlogin|signup|auth|two-?step)/i.test(caminho)) fora.onde = 'login';
    else if (new RegExp('^/users/' + fora.u + '/trade/?$', 'i').test(caminho)) fora.onde = 'trade';
    else if (/^\/(home|discover|charts)?\/?$/i.test(caminho)) fora.onde = 'inicio';
    else return;
    fora.em = Date.now();
  }

  // Abre a trade nesta mesma tela e marca os itens. Close traz de volta ao TT.
  async function irParaRoblox(l) {
    const eu = { u: l.u, onde: '', em: 0 };
    const vale = () => fora === eu && !fechada;
    const guardar = (x) => gravar('marcar', Object.assign({ t: Date.now() }, x));
    fora = eu;
    guardar({ r: 'fechou' });
    const abrir = () => Promise.race([Promise.resolve(wv.loadURL(enderecoTrade(eu.u))).then(() => true, () => false), esperar(20000)]);
    if ((await abrir()) !== true && vale()) {
      // Deu erro ou demorou: se a tela ainda é a do TT, desiste e devolve os botões.
      await esperar(1500);
      const aqui = vale() && (await Promise.race([Promise.resolve(wv.evaluateJavaScript('typeof window.receberBusca', false)).catch(() => ''), esperar(2000)]));
      if (vale() && aqui === 'function') {
        guardar({ r: 'falhou' });
        fora = null;
        await wv.loadHTML(html(await montarEstado(est, 'A página do Roblox não abriu'))); // também cancela o que estava abrindo
        return;
      }
    }
    const fim = Date.now() + 15 * MIN;
    let logou = false;
    let voltas = 0;
    let tentativas = 0;
    while (vale() && Date.now() < fim) {
      if (eu.onde === 'login' && !logou) {
        logou = true;
        guardar({ r: 'login' });
      } else if (eu.onde === 'inicio' && logou && voltas < 2) {
        voltas++; // entrou na conta e caiu no início: volta para a trade
        eu.onde = '';
        await abrir();
      } else if (eu.onde === 'trade' && Date.now() - eu.em > 3000) { // 3 s: a página anterior (login) já saiu
        const em = eu.em;
        const js = '(' + marcarNaPagina.toString() + ')(' + serializar(l) + ', completion)';
        // Para de esperar se a página mudar ou fechar.
        const mudou = async () => {
          const ate = Date.now() + 150000;
          while (vale() && eu.em === em && Date.now() < ate) await esperar(1000);
          return null;
        };
        const m = lerMarca(await Promise.race([Promise.resolve(wv.evaluateJavaScript(js, true)).catch(() => null), mudou()]));
        if (!vale()) return;
        if (m.r !== 'fora' && !(m.r === 'semresposta' && eu.em !== em)) {
          guardar(m);
          return;
        }
        if (++tentativas > 20) return;
      }
      await esperar(1500);
    }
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

  // O que usa a rede: por fora da fila, um de cada por vez (toque duplo não repete).
  const PORFORA = {
    cacarAgora: () => cacar('b', est.nunca),
    sondar: (mostrar) => sondar(() => !fechada, mostrar),
    pegarFrase: () => pegarFrase(),
    verificar: () => verificarFrase(),
    publicar: (mostrar, p) => publicarAnuncio(est, p.k),
  };
  function porFora(p) {
    const nome = p.acao;
    if (ANDANDO[nome]) return;
    ANDANDO[nome] = '…';
    const mostrar = (aviso) => {
      fila = fila.then(async () => rodarNaPagina('receber', await montarEstado(est, aviso))).catch((e) => anotarErro(nome, e));
    };
    mostrar();
    PORFORA[nome](mostrar, p).catch((e) => {
      anotarErro(nome, e);
      return 'Não deu: ' + limparTexto((e && e.message) || e);
    }).then((aviso) => {
      delete ANDANDO[nome];
      mostrar(aviso);
    });
  }

  wv.shouldAllowRequest = (req) => {
    const url = (req && req.url) || '';
    if (fora) {
      // A página do Roblox não manda no TT.
      if (url.indexOf(PONTE) === 0) return false;
      notarLugar(url);
      return true;
    }
    if (url.indexOf(PONTE) !== 0) return true;
    const p = lerPedido(url);
    if (p.t === ultimo) return false; // o mesmo pedido duas vezes
    ultimo = p.t;
    if (p.acao === 'conferir') {
      conferir(p.u);
      return false;
    }
    if (Object.prototype.hasOwnProperty.call(PORFORA, p.acao)) {
      porFora(p);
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
  // Fechou a página do Roblox: volta para o TT em vez de sair.
  while (fora) {
    mostrada = false;
    fora = null;
    await Promise.race([Promise.resolve(wv.loadHTML(html(await montarEstado(est)))).catch((e) => anotarErro('loadHTML', e)), esperar(4000)]);
    const volta = wv.present(true);
    mostrada = true;
    await volta;
  }
  fechada = true;
  // Anúncio no meio do envio: espera a resposta para gravar o resultado.
  for (let k = 0; ANDANDO.publicar && k < 60; k++) await esperar(1000);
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
.lemb{background:var(--anil)}
.cont{padding:12px 16px;gap:2px;background:var(--rosa)}
.cont b{font-size:24px;font-weight:900;line-height:1}
.ad{background:var(--rosa)}
.ad h2{font-size:34px;font-weight:900;line-height:1;letter-spacing:-.03em}
.ad>button{min-height:56px;border-radius:18px;font-size:18px}
.ad .solto{min-height:44px;background:transparent;border:2px solid rgba(0,0,0,.45);color:#000;font-size:15px}
.frase{padding:14px;border-radius:16px;background:#000;color:var(--luz);font-size:17px;overflow-wrap:anywhere;-webkit-user-select:text;user-select:text}
.tags{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}
.tags button.on{background:var(--luz);color:#000}
.caca h2{color:var(--menta);font-size:28px;font-weight:900;line-height:1.05;letter-spacing:-.03em}
.caca .passos h2{color:var(--luz);font-size:17px;letter-spacing:0}
.ult{display:flex;flex-direction:column;gap:4px;padding:12px 14px;border-radius:16px;background:var(--grafite)}
.fol{background:var(--lilas)}
.fol h2{font-size:28px;font-weight:900;line-height:1;letter-spacing:-.03em}
.fol button{min-height:52px}
.tres{padding-left:20px}
.tres li{margin:2px 0}
.num{display:block;font-size:34px;font-weight:900;line-height:1.1}
.rel{background:var(--luz)}

.voto{display:flex;flex-direction:column;gap:6px;margin-top:auto}
.voto div{display:flex;gap:6px}
.voto button{flex:1;min-width:0;padding:0 4px;background:transparent;border:2px solid var(--risco)}
.cor .voto button{background:transparent;border-color:rgba(0,0,0,.45);color:#000}
.voto button.on{background:var(--luz);border-color:var(--luz);color:#000}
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
.lista.solta li{padding:8px 14px}
.lista.solta li>span:first-child{overflow-wrap:anywhere;white-space:normal}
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
      (id === 'marcar' ? b('lado', 'Só um lado', 'Só um lado') : '') + '</div></div>';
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
  // Um passo por vez: pegar a frase, pôr na bio, conferir, montar.
  function tTradeAd() {
    var a = S.ad;
    var h = '<h2>Trade ad pelo TT</h2>';
    var parado = a.andando ? ' disabled' : '';
    if (!a.cofre) return h + '<p>O TT não alcança o cofre do iPhone, onde o acesso ficaria guardado. Copie o relatório e mande no chat.</p>';
    if (!a.eu) return h + '<p>Abra o Trade Helper primeiro. O TT usa o seu perfil de lá.</p>';
    if (a.conectado) {
      h += "<p>Conectado ao Rolimon's.</p>" +
        (a.ultimo ? '<p class="mini">Último, ' + a.ultimo.hora + ': ' + e(a.ultimo.texto) + '.</p>' : '') +
        '<button type="button" data-ir="anunciar">Montar anúncio</button>' +
        (abertos.apagar ? '<div class="dupla"><button type="button" data-a="apagarAcesso">Apagar mesmo</button><button type="button" data-abre="apagar">Manter</button></div>'
          : '<button type="button" class="solto" data-abre="apagar">Apagar acesso</button>');
    } else if (!a.frase) {
      h += "<p>O Rolimon's confere que a conta é sua com uma frase na bio. O TT não entra na sua conta do Roblox.</p>" +
        '<button type="button" data-a="pegarFrase"' + parado + '>' + (a.andando === 'frase' ? 'Pegando…' : 'Pegar a frase') + '</button>';
    } else {
      h += '<p>Cole esta frase na bio do seu perfil do Roblox e salve. Depois volte aqui.</p><div class="frase">' + e(a.frase) + '</div>' +
        '<button type="button" data-a="copiarFrase">Copiar a frase</button>' +
        '<button type="button" data-a="verificar"' + parado + '>' + (a.andando === 'verificar' ? 'Conferindo…' : 'Já coloquei') + '</button>' +
        '<button type="button" class="solto" data-a="pegarFrase"' + parado + '>Trocar a frase (esta deixa de valer)</button>';
    }
    return h + (a.falha ? '<p><b>Não deu:</b> ' + e(a.falha) + '</p>' : '') +
      (a.tentou ? voto('frase', "O Rolimon's aceitou a frase?") : '') +
      (a.ultimo ? voto('anuncio', 'O anúncio apareceu no site?') : '');
  }
  function linhasAd(itens) {
    return itens.map(function (i) { return '<div class="it">' + foto(i) + '<div><span class="nm">' + e(i.nome) + '</span><small>' + preco(i) + '</small></div></div>'; }).join('');
  }
  function tAnunciar() {
    var a = S.ad;
    var T = a.trade;
    var h = cab('Montar anúncio', 'inicio');
    if (S.falta === 'tudo') return h + vazio('Abra o Trade Helper primeiro', 'O TT usa os itens que ele guarda. Depois volte e releia.') + RELER;
    h += '<div class="lados">' + ladoMontar('adDou', 'Você dá', T.dou) + ladoMontar('adQuero', 'Você quer', T.quero) + '</div>' +
      '<div><h3>Tags</h3><div class="tags">' + Object.keys(a.todasTags).map(function (t) {
        var on = a.tags.indexOf(t) >= 0;
        return '<button type="button" data-a="tag" data-k="' + t + '" aria-pressed="' + on + '"' + (on ? ' class="on"' : '') + '>' + a.todasTags[t] + '</button>';
      }).join('') + '</div><p class="mini cinza" style="margin-top:6px">Itens que você quer e tags dividem 4 vagas.</p></div>';
    if (a.falta) return h + '<p class="cinza">' + e(a.falta) + '</p>';
    if (!abertos.previa) return h + '<button type="button" class="grande" data-abre="previa">Ver a prévia</button>';
    return h + '<div class="resumo"><h2>Assim vai para o Rolimon\'s</h2><span class="mini cinza">Você dá</span>' + linhasAd(T.dou.itens) +
      '<span class="mini cinza">Você quer</span>' + linhasAd(T.quero.itens) +
      (a.tags.length ? '<p>Tags: ' + a.tags.map(function (t) { return a.todasTags[t]; }).join(', ') + '</p>' : '') +
      (T.pct !== null ? '<div class="linha">' + dif(T.pct) + '</div>' : '') + '</div>' +
      '<button type="button" class="grande" data-a="publicar" data-k="' + e(a.chave) + '"' + (a.conectado && !a.livre && !a.andando ? '' : ' disabled') + '>' +
      (a.andando === 'publicar' ? 'Publicando…' : !a.conectado ? "Conecte o Rolimon's primeiro" : a.livre ? 'Próximo às ' + a.livre : 'Publicar') + '</button>' +
      (a.ultimo ? '<p class="mini ' + (a.ultimo.bom ? 'verde' : 'risco') + '">Último, ' + a.ultimo.hora + ': ' + e(a.ultimo.texto) + '.</p>' : '<p class="mini cinza">Todo mundo no Rolimon\'s vai ver este anúncio.</p>');
  }
  function passosAutomacao() {
    return '<h2>Automação</h2><ol><li>No app Atalhos: Automação, +, Hora do Dia.</li>' +
      '<li>Escolha o horário, Diariamente e Executar Imediatamente.</li>' +
      '<li>Adicione a ação Run Script, do Scriptable, e escolha o script do Trade Test.</li>' +
      '<li>Desligue Abrir ao Executar e Mostrar ao Executar.</li>' +
      '<li>Para testar na hora, toque em ▶ e volte aqui: aparece uma linha nova.</li></ol>' +
      '<p>Cada automação roda uma vez por dia, no horário dela. Se o horário de hoje já passou, só roda amanhã.</p>';
  }
  function tCacador() {
    var c = S.lab.caca;
    var u = c.hist[0];
    var ab = !!abertos.caca;
    var hist = !!abertos.cacaHist;
    return '<div><h2>Caçar overpay sozinho</h2><p class="cinza" style="margin-top:6px">Em cada automação, o TT lê os anúncios e avisa se alguém paga a mais por um item seu.</p></div>' +
      '<button type="button" class="chave' + (c.ligado ? ' on' : '') + '" data-a="ligar" aria-pressed="' + c.ligado + '">' + (c.ligado ? '✓ Caçando na automação' : 'Caçar overpay na automação') + '</button>' +
      (u ? '<div class="ult"><span class="mini cinza">Última, ' + u.hora + ', pelo ' + u.o + (u.net ? ', ' + u.net : '') + '</span><b>' + e(u.texto) + '</b>' +
        (u.melhor ? '<span class="mini verde">' + e(u.melhor) + '</span>' : '') + '</div>' : '<p class="mini cinza">Ainda não rodou. Toque em Rodar agora para ver como fica.</p>') +
      '<button type="button" class="grande" data-a="cacarAgora"' + (c.andando ? ' disabled' : '') + '>' + (c.andando ? 'Lendo os anúncios…' : 'Rodar agora') + '</button>' +
      '<p class="mini cinza">Avisos hoje: ' + c.hoje + ' de ' + c.max + '. Das 0h às 8h não avisa.</p>' +
      (c.hist.length > 1 ? '<button type="button" data-abre="cacaHist" aria-expanded="' + hist + '">' + (hist ? 'Fechar histórico' : 'Ver as últimas') + '</button>' +
        (hist ? '<ul class="lista solta">' + c.hist.slice(1).map(function (h) {
          return '<li><span>' + h.hora + ', ' + h.o + ': ' + e(h.texto) + '</span></li>';
        }).join('') + '</ul>' : '') : '') +
      '<button type="button" data-abre="caca" aria-expanded="' + ab + '">' + (ab ? 'Fechar passo a passo' : 'Como ligar a automação') + '</button>' +
      (ab ? '<div class="passos">' + passosAutomacao() + '</div>' : '') +
      voto('cacador', 'Rodou com o iPhone bloqueado?');
  }
  function tFolego() {
    var f = S.lab.folego;
    return '<div><h2>Fôlego</h2><p style="margin-top:6px">Quanto tempo o iPhone deixa o TT vivo na automação? Se for muito, uma só cobre horas.</p></div>' +
      '<ol class="tres"><li>No Atalhos, ligue Allow Long Running na ação do TT.</li><li>Toque em Armar aqui.</li>' +
      '<li>Rode o atalho no ▶, bloqueie o iPhone e volte em 30 min.</li></ol>' +
      (f.ultimo ? '<div><span class="mini">Durou, em ' + f.ultimo.hora + '</span><b class="num">' + f.ultimo.durou + '</b><span class="mini">' + e(f.ultimo.texto) + '</span></div>' : '') +
      '<button type="button" data-a="armar" aria-pressed="' + f.armado + '">' + (f.armado ? 'Armado. Agora rode o atalho' : 'Armar') + '</button>' +
      (f.armado ? '<p class="mini">Tocar de novo desarma. Nessa vez o caçador não roda.</p>' : '');
  }
  function tSondas() {
    var s = S.lab.sondas;
    return '<div><h2>Sondas</h2><p class="cinza" style="margin-top:6px">Vê quais dados do Rolimon\'s dá para usar. Toque e espere até 1 min.</p></div>' +
      (s.lista.length ? '<ul class="lista solta">' + s.lista.map(function (x) {
        return '<li><span><b class="' + (x.serve ? 'verde' : 'risco') + '">' + e(x.nome) + (x.serve ? ': serve' : ': não serve') + '</b><br>' + e(x.texto) +
          (x.medida ? '<br><span class="mini cinza">' + x.medida + '</span>' : '') + '</span></li>';
      }).join('') + '</ul>' : '') +
      '<button type="button" data-a="sondar"' + (s.andando || s.libera ? ' disabled' : '') + '>' +
      (s.andando ? 'Sondando ' + s.andando : s.libera ? 'Sondar de novo às ' + s.libera : 'Sondar') + '</button>';
  }
  function tMontada() {
    var t = S.teste;
    var h = '<div><h2>Marcar os itens</h2>';
    var falha = S.testeFalha ? '<p>' + e(S.testeFalha) + '</p>' : '';
    if (!t || (!t.vale && !t.marca)) {
      return h + '<p style="margin-top:6px">O TT abre a trade de alguém e marca os itens dos dois lados. Ele nunca envia.</p></div>' + falha +
        '<button type="button" data-a="preparar">Preparar teste</button>';
    }
    return h + '</div><div class="par"><div>' + foto(t.meu) + '<span class="mini cinza">Seu item</span><span class="nm">' + e(t.meu.nome) + '</span></div>' +
      '<div>' + foto(t.dela) + '<span class="mini cinza">Item de ' + e(t.nome) + '</span><span class="nm">' + e(t.dela.nome) + '</span></div></div>' +
      (t.marca ? '<p><b>O que o TT viu:</b> ' + e(t.marca) + '</p>' : '') +
      (t.vale ? '<p>Se o Roblox pedir, entre na sua conta lá dentro. Espere a faixa verde, olhe os itens e toque em Close para voltar. <b>É só teste: não envie.</b></p>' +
        '<button type="button" data-a="testar">' + (t.aberto ? 'Abrir de novo' : 'Abrir e marcar') + '</button>' : '') +
      (t.marca ? voto('marcar', 'Os itens foram marcados?') : '') + falha +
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
      (l ? '<p class="mini">Próximo às <b>' + l.proximo + '</b>. ' + (l.faltam === 1 ? 'Falta 1' : 'Faltam ' + l.faltam) + ', até ' + l.fim + '.</p>'
        : '<p class="mini">Avisa a cada 15 min. O toque abre a criação do anúncio.</p>') +
      '<div class="dupla"><button type="button" data-a="lembrar" data-h="2" aria-label="Lembrar por 2 horas">2 h</button>' +
      '<button type="button" data-a="lembrar" data-h="4" aria-label="Lembrar por 4 horas">4 h</button>' +
      (l ? '<button type="button" data-a="cancelar">Cancelar</button>' : '') + '</div>';
  }
  function tContador() {
    return '<div class="linha"><h2>Enviadas em 24&nbsp;h</h2><b>' + S.enviadas + ' de ' + S.maximo + '</b></div>' +
      (S.vaga ? '<p class="mini">Próxima vaga volta às ' + S.vaga + '.</p>' : '');
  }
  function tRelatorio() {
    var n = Object.keys(S.votos).length;
    var falta = S.testes - n;
    return '<div class="linha"><h2>Relatório</h2><span class="mini">' + n + ' de ' + S.testes + ' respondidos</span></div>' +
      '<p>' + (falta ? (falta === 1 ? 'Falta 1 resposta.' : 'Faltam ' + falta + ' respostas.') : 'Tudo respondido. Copie e cole no chat.') + '</p>' +
      '<button type="button" data-a="copiar">Copiar relatório</button>';
  }

  // ----- Mass Send -----
  // l: 'dou' e 'quero' (Mass Send) ou 'adDou' e 'adQuero' (trade ad).
  function itensDe(l) {
    return l === 'adDou' ? S.ad.trade.dou.itens : l === 'adQuero' ? S.ad.trade.quero.itens : S.trade[l].itens;
  }
  function maxDe(l) { return S.ladoMax - (l === 'adQuero' ? S.ad.tags.length : 0); }
  function ehMeu(l) { return l === 'dou' || l === 'adDou'; }
  function vagas(l, itens) {
    var h = itens.map(function (i) {
      return '<button type="button" class="vaga" data-a="tirar" data-lado="' + l + '" data-id="' + e(i.id) + '" aria-label="Tirar ' + e(i.nome) + '">' +
        foto(i) + '<span class="nm">' + e(i.nome) + '</span><span class="cinza">' + preco(i) + '</span></button>';
    }).join('');
    if (itens.length < maxDe(l)) h += '<button type="button" class="vaga mais" data-ir="escolher" data-lado="' + l + '" aria-label="Adicionar item">+</button>';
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
      '<li>O TT faz uma fila de quem pode querer. Quem esteve online nas últimas 24 h vem antes.</li>' +
      '<li>Ele abre a trade vazia de cada pessoa. Você marca os itens e envia.</li></ol></div>';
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
    return cab(ehMeu(lado) ? 'O que você dá' : 'O que você quer', lado.indexOf('ad') === 0 ? 'anunciar' : 'montar') +
      '<p class="cinza">' + itensDe(lado).length + ' de ' + maxDe(lado) + ' escolhidos</p>';
  }
  function tLista() {
    var q = $('busca').value.trim();
    var ja = itensDe(lado);
    var itens;
    var titulo = '';
    if (ehMeu(lado)) {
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
      var fim = ja.length >= maxDe(lado) || (ehMeu(lado) && usados >= i.livres);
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
      : '<button type="button" class="grande" data-a="abrir"' + u + (cheio ? ' disabled' : '') + '>' + (cheio ? 'Próxima vaga às ' + S.vaga : 'Abrir trade') + '</button>' +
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
    por('tradead', tTradeAd());
    por('anunciar', tAnunciar());
    por('montada', tMontada());
    por('mass', tMass());
    por('lembrete', tLembrete());
    por('contador', tContador());
    por('cacador', tCacador());
    por('folego', tFolego());
    por('sondas', tSondas());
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
    abertos.encerrar = abertos.porque = abertos.previa = abertos.apagar = false;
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
    if (ehMeu(lado) || r.q !== $('busca').value.trim()) return 1; // já digitou outra coisa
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
    if (!ehMeu(lado) && q.length >= 2 && busca.q !== q) tempoBusca = setTimeout(function () { pedir('buscar', { q: q }); }, 250);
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
    ocupado = Date.now() + (acao === 'preparar' ? 75000 : acao === 'ensaiar' ? 40000 : 5000);
    abertos.porque = abertos.apagar = false;
    var espera = { ensaiar: ['Buscando…', 'montar'], preparar: ['Procurando alguém…', 'montada'], conferir: ['…', 'rodar'] }[acao];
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

  // Solta o Publicar quando os 15 min passam.
  setInterval(function () {
    if (S.ad.livre && document.visibilityState === 'visible' && Date.now() > ocupado) pedir('atualizar');
  }, 30000);

  desenhar();
  if (S.aviso) toast(S.aviso);
}

function html(estado) {
  const camada = (id, dentro, on) => '<div class="tela' + (on ? ' on' : '') + '" id="t-' + id + '">' + dentro + '</div>';
  const bloco = (id, classe) => '<section class="t ' + classe + '" id="' + id + '"></section>';
  return '<!doctype html><html lang="pt-BR"><head><meta charset="utf-8">' +
    '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"><title>Trade Test</title><style>' + CSS + '</style></head><body>' +
    camada('inicio', '<div class="dentro"><h1>Trade Test</h1><main class="mosaico">' +
      bloco('tradead', 'larga cor ad') + bloco('montada', 'larga cor mont') + bloco('cacador', 'larga escura caca') + bloco('folego', 'larga cor fol') +
      bloco('sondas', 'larga escura') + bloco('relatorio', 'larga cor rel') +
      bloco('mass', 'larga cor mass') + bloco('contador', 'larga cor cont') + bloco('lembrete', 'larga cor lemb') + '</main></div>', true) +
    camada('anunciar', '<div class="dentro coluna" id="anunciar"></div>') +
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
  if (!ctx.origem) return abrirTela(ctx);
  pulsar(ctx.origem);
  if (ctx.origem === 'widget') return; // o widget não faz rede
  try {
    // Armado, esta execução é só do fôlego (sem rede).
    if (await tomarFolego()) return;
    const d = objeto(ler('estado'));
    if (d.cacar === true) await cacar('a', objeto(d.nunca));
  } catch (e) {
    anotarErro('atalhos', e);
  }
}

module.exports = { executar };
