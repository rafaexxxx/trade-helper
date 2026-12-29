// Trade Test (TT): laboratório separado do Trade Helper. Carregado por tt/colar.js.
// Só lê os arquivos do Trade Helper; tudo que grava fica em Library/trade-test/.
// Não envia trade e não usa senha, cookie nem token do Roblox. Publica anúncio com o toque dele, ou sozinho
// só os da fila, que ele viu na prévia e ligou;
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
const RODADA = '8';
const TESTES = {}; // na 8 o TT mede tudo sozinho
const CONFIRMADOS = 'avisos, lembrete, abrir a trade, último online, trade ad com toque, caçador com o iPhone bloqueado, caçar seguido e anúncio sozinho pelo Atalhos, widget caçando e publicando, fila passando para o próximo';
const VOTOS = { sim: 'Funcionou', nao: 'Não funcionou' };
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

function montarWidget() {
  const agora = Date.now();
  const c = objeto(ler('cacador'));
  const u = lista(c.hist).filter((h) => h.ads != null).slice(-1)[0];
  const ligado = objeto(ler('estado')).cacar === true;
  const w = new ListWidget();
  const f = lerFila();
  const prox = f.ligada ? escolherAd(f.itens).item : null;
  // Com a fila ligada, pede a atualização para logo depois de o próximo anúncio liberar, nunca antes. O iOS pode atrasar.
  const livre = prox ? adLivreEm() : 0;
  // Pulou só porque outra execução segurava a trava: volta em 5 min, não em 15.
  const logo = prox && !livre && widgetTravado;
  w.refreshAfterDate = new Date(logo ? agora + 5 * MIN : livre && livre - agora < 20 * MIN ? livre + 5000 : agora + PULSO_MIN * MIN);
  w.url = enderecoTT();
  if (config.runsInAccessoryWidget) {
    w.addText(prox ? 'Anúncio ' + (livre ? hora(livre) : 'sai na próxima atualização') + ': ' + prox.nome : !ligado ? 'TT desligado' : u ? 'TT ' + hora(u.t) + ', ' + u.ads : 'TT sem caçada');
    return w;
  }
  w.backgroundColor = new Color('#000000');
  w.setPadding(14, 14, 14, 14);
  const texto = (s, fonte, cor, linhas) => {
    const t = w.addText(s);
    t.font = fonte;
    t.textColor = new Color(cor);
    t.lineLimit = linhas || 1;
    t.minimumScaleFactor = 0.6;
  };
  if (prox) {
    texto('Próximo anúncio', Font.semiboldRoundedSystemFont(13), '#9a9aa1');
    if (livre) texto(hora(livre), Font.blackRoundedSystemFont(36), '#7ee0ae');
    else texto('Sai na próxima atualização', Font.blackRoundedSystemFont(17), '#7ee0ae', 2);
    texto(prox.nome, Font.semiboldRoundedSystemFont(13), '#f5f5f7');
    w.addSpacer();
    texto(!ligado ? 'Caçador desligado' : u ? 'Caçada ' + hora(u.t) + ', ' + u.ads : 'Nenhuma caçada', Font.semiboldRoundedSystemFont(12), '#9a9aa1');
    texto(c.achado ? c.achado.ganho : 'Nenhum achado', Font.boldRoundedSystemFont(13), '#b8a6ff');
    return w;
  }
  texto(ligado ? 'Última caçada' : 'Caçador desligado', Font.semiboldRoundedSystemFont(13), '#9a9aa1');
  texto(u ? hora(u.t) : '--:--', Font.blackRoundedSystemFont(40), '#7ee0ae');
  texto(u ? u.ads + ' anúncios' : 'Nenhuma ainda', Font.semiboldRoundedSystemFont(13), '#f5f5f7');
  w.addSpacer();
  const a = c.achado;
  texto(a ? a.ganho : 'Nenhum achado', Font.boldRoundedSystemFont(13), '#b8a6ff');
  if (a) texto('achado ' + horaCurta(a.t), Font.semiboldRoundedSystemFont(12), '#9a9aa1');
  return w;
}

// Sem rede e sem tela.
function pulsar(origem) {
  try {
    registrarPulso(origem);
  } catch (e) {
    anotarErro('pulso ' + origem, e);
  }
}

// ---------- Estado do TT ----------
function lerEstado() {
  const d = objeto(ler('estado'));
  const f = objeto(d.filtros);
  const r = objeto(d.rodada);
  return {
    votos: objeto(d.votos), // teste -> { r (VOTOS), t }; os de rodadas velhas ficam, mas não contam
    cacar: d.cacar === true, // caçar overpay em cada execução do Atalhos
    vistos: objeto(d.vistos), // userId -> { t, m (VISTO; sem m = abri) }
    nunca: objeto(d.nunca), // userId -> { n: nome, t, m (NUNCA) }
    enviadas: lista(d.enviadas).filter((t) => t > 0), // ms de cada "Sim" em "Mandou?"
    mandadas: lista(d.mandadas).filter((x) => x && Array.isArray(x.dou)), // { t, dou }: para o aviso de cópia repetida
    revisado: String(d.revisado || ''), // a trade ruim em que ele marcou "Revisei"
    online: d.online || null, // teste do último online: { t, item, total, com, d1, d7 }
    // Trade ad pelo TT: até 4 itens dele; pedidos e tags dividem as 4 vagas do outro lado.
    adDou: lista(d.adDou).map(String).slice(0, LADO_MAX),
    adQuero: lista(d.adQuero).map(String).slice(0, LADO_MAX),
    adTags: lista(d.adTags).filter((t) => TAGS[t]).slice(0, LADO_MAX),
    adEdit: d.adEdit ? String(d.adEdit) : null, // o anúncio da fila que está aberto para editar
    adGuardado: d.adGuardado || null, // o que estava montado antes de editar: { dou, quero, tags }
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
async function conferirPessoa(u, aindaVale, segundos) {
  try {
    const texto = await pedirRede('https://api.rolimons.com/players/v1/playerassets/' + u, segundos || 15, aindaVale);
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

// leve: sem fotos e anúncios salvos; no widget a memória é curta.
function lerTradeHelper(leve) {
  const r = { falta: 'tudo', salvoEm: 0, eu: 0, meus: {}, uaids: {}, catalogo: {}, anuncios: [], alvos: [], fotos: {} };
  const dir = dirTH();
  if (!fm.fileExists(dir)) return r;
  r.eu = Number(objeto(lerArquivo(dir, 'ajustes')).userId) || 0;
  const cat = objeto(lerArquivo(dir, 'cache_catalogo'));
  r.catalogo = objeto(objeto(cat.dados).items);
  if (!leve) r.fotos = objeto(lerArquivo(dir, 'miniaturas'));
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
  if (!leve) r.anuncios = lista(objeto(lerArquivo(dir, 'anuncios')).lista);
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

// ---------- 5. Caçador ----------
// Arquivos próprios: o Atalhos e o widget nunca gravam o estado, que é da tela.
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
const CACA_VISTOS_MS = 30 * MIN; // só conta quantos são novos; a lista gira em minutos
const CACA_HIST = 150;
const CACA_ORIGENS = { w: 'Widget', a: 'Atalhos', b: 'Botão' };
const WIDGET_CEDO_MS = 8000; // acordou até isto antes de liberar: espera e publica
const ATALHOS_CEDO_MS = 12000; // o mesmo no Atalhos: dá tempo de conferir o inventário antes
const WIDGET_MAX_MS = 10000;
const TRAVA_WIDGET_MS = 20000;
const WIDGET_SOBRA_MS = 8000; // publicar levou mais que isto: não sobra tempo para caçar na mesma atualização
const CACA_PASSO_MS = 2 * MIN; // entre uma leitura e outra
const CACA_MAX_MS = 30 * MIN; // por execução do Atalhos
const CACA_BATIDA_MS = 20000;
const CACA_PARADO_MS = MIN; // batida mais atrasada que isto: o iOS congelou a execução
const TRAVA_MS = 2 * MIN; // maior que o pedido mais lento; se a execução morrer, vence sozinha
const TRAVA_ESPERA_MS = MIN; // só esperando: se o iOS matar aqui, os outros voltam antes
const FILA_ORIGENS = { w: 'Widget', a: 'Atalhos', f: 'TT aberto', n: 'Aviso', m: 'Botão Publicar agora' };
let widgetTravado = false; // nesta atualização, o widget pulou porque outra execução segurava a trava
const ANDANDO = {}; // o que roda por fora da fila da tela: { cacarAgora, publicar, ... }

// Lê, muda e grava sem esperar nada no meio: outra execução não entra entre os passos.
function mudar(nome, fn) {
  const d = objeto(ler(nome));
  const r = fn(d);
  gravar(nome, d);
  return r;
}

// Uma execução por vez, entre Atalhos, widget e tela. null = outra está rodando.
const travada = () => {
  const resta = Number(objeto(ler('trava')).ate) - Date.now();
  return resta > 0 && resta <= TRAVA_MS;
};
function pegarTrava(o) {
  if (travada()) return null;
  const id = Date.now() + '-' + Math.random();
  const segurar = (ms) => gravar('trava', { id, o, ate: Date.now() + (ms || (o === 'w' ? TRAVA_WIDGET_MS : TRAVA_MS)) });
  segurar();
  // Venceu enquanto o iOS segurava a execução: não é mais minha, mesmo que ninguém tenha pegado.
  const minha = () => travada() && objeto(ler('trava')).id === id;
  return {
    o,
    minha,
    renovar: (ms) => {
      if (!minha()) return false;
      segurar(ms);
      return true;
    },
    soltar: () => { if (objeto(ler('trava')).id === id) gravar('trava', {}); },
  };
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

// Por que um anúncio que pede item dele foi cortado: cada um conta em um motivo só.
const CORTES = { falta: 'pede também item que você não tem', adds: 'pede adds', tag: 'outra tag', baixo: 'ganho baixo', freio: 'freio', outro: 'nunca mais, projected, sem preço ou só Robux' };
const TAG_NUMERO = ['', 'demand', 'rares', 'robux', 'any', 'upgrade', 'downgrade', 'rap', 'wishlist', 'projecteds', 'adds'];
const nomeTag = (t) => String(TAG_NUMERO[t] || t).toLowerCase().slice(0, 20); // a API manda número ou nome
const CACA_EXEMPLOS = 5; // cortados que vão para o relatório

// Os anúncios que pagam a mais e pedem só itens livres dele. Primeiro os que pedem 1 item, depois o maior ganho (%).
function acharOverpay(ads, nunca) {
  const livres = [];
  for (const id of Object.keys(TH.meus)) for (let k = 0; k < TH.meus[id]; k++) livres.push(id);
  const r = { bons: [], pedem: 0, cortes: {}, exemplos: [] };
  for (const k of Object.keys(CORTES)) r.cortes[k] = 0;
  const nomes = (l) => l.map((i) => i.nome).join(' + ');
  const conta = (ad) => {
    const dou = ad.pede.map(descreverItem);
    const rec = ad.da.map(descreverItem);
    const d = dou.reduce((s, i) => s + valorDe(i), 0);
    const v = rec.reduce((s, i) => s + valorDe(i), 0) + ad.robux * 0.7; // o Roblox fica com 30% dos Robux
    const pct = ((v - d) / d) * 100;
    return {
      dou, rec, d, v, pct, semConta: dou.concat(rec).some((i) => !(valorDe(i) > 0)) || rec.some((i) => i.projected),
      ganho: (v < d ? '-' : '+') + fmtNum(Math.abs(v - d)) + ' (' + textoPct(pct) + ')',
      recebe: nomes(rec) + (ad.robux ? ' + ' + fmtNum(ad.robux) + ' Robux' : ''),
    };
  };
  for (const ad of ads) {
    // Os dele e os que não pedem nenhum item dele (só tags, por exemplo) nem contam.
    const tenho = quantosTem(livres, ad.pede);
    if (ad.u === TH.eu || !tenho) continue;
    r.pedem++;
    const { dou, d, v, pct, semConta, ganho, recebe } = conta(ad);
    const pouco = pct < CACA_PCT || v - d < CACA_VALUE;
    const demais = v > d * CACA_FREIO;
    // Uma tag junto do item pede algo a mais: a conta exata não vale.
    const corte = !ad.u || nunca[ad.u] || !ad.da.length ? 'outro' : tenho < ad.pede.length ? 'falta'
      : ad.tags.some((t) => nomeTag(t) === 'adds') ? 'adds' : ad.tags.length ? 'tag' : semConta ? 'outro' : pouco ? 'baixo' : demais ? 'freio' : '';
    if (corte) {
      r.cortes[corte]++;
      r.exemplos.push({
        corte, tags: ad.tags.map(nomeTag).join(', '), da: recebe, pede: nomes(dou), ganho: semConta ? '' : ganho,
        passa: tenho === ad.pede.length && !semConta && !pouco && !demais,
      });
      continue;
    }
    r.bons.push({
      u: ad.u, nome: ad.nome, ms: ad.ms, id: ad.id, pct, um: dou.length === 1,
      chave: ad.u + '|' + ad.da.slice().sort().join() + '|' + ad.robux + '|' + ad.pede.slice().sort().join(),
      ganho,
      quer: (dou.length === 1 ? 'Quer só o seu ' : 'Quer só os seus ') + nomes(dou),
      recebe: 'Você recebe ' + recebe,
    });
  }
  r.bons.sort((a, b) => b.um - a.um || b.pct - a.pct);
  return r;
}

// Uma caçada: 1 pedido, no máximo 1 aviso. o = 'a' (Atalhos), 'w' (widget) ou 'b' (botão). Devolve o texto do toast.
// vale() = false: a trava não é mais desta execução, então não pede nem avisa.
async function cacar(o, nunca, vale) {
  const t = Date.now();
  // A linha entra antes da rede: se o iOS matar no meio, a etapa mostra onde parou.
  const vez = mudar('cacador', (d) => {
    d.hist = lista(d.hist);
    const u = d.hist[d.hist.length - 1];
    if (u && Math.abs(t - u.t) < CACA_ENTRE_MS) return false;
    d.hist = d.hist.concat([{ t, o, app: config.runsInApp ? 1 : 0, etapa: 'esperando a rede' }]).slice(-CACA_HIST);
    return true;
  });
  if (!vez) return 'Rodou agora há pouco. Espere 1 min.';
  const noHist = (d, x) => Object.assign(lista(d.hist).find((h) => h.t === t) || {}, x);
  const anotar = (x) => mudar('cacador', (d) => { noHist(d, x); });
  const info = {};
  try {
    const texto = await pedirRede(URL_LISTA, o === 'w' ? 4 : 10, vale, info); // com a folga, 9 ou 15 s no total
    if (texto === null || !vale()) throw new Error('passou do tempo ou o iOS congelou');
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
    TH = lerTradeHelper(o !== 'b');
    if (TH.falta === 'tudo') throw new Error('sem os seus itens: abra o Trade Helper uma vez');
    const r = acharOverpay(ads, nunca);
    const agora = Date.now();
    const manda = mudar('cacador', (d) => {
      d.vistos = objeto(d.vistos);
      d.avisados = objeto(d.avisados);
      for (const k of Object.keys(d.vistos)) if (!(agora - d.vistos[k] < CACA_VISTOS_MS)) delete d.vistos[k];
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
      // Para decidir sobre as regras: sem repetir, primeiro os que só a tag cortou, depois os mais novos.
      const jaTem = {};
      delete d.tags; // o nome da rodada 7
      d.exemplos = r.exemplos.map((x) => Object.assign({ t: agora }, x)).concat(lista(d.exemplos)).filter((x) => {
        const k = [x.tags, x.da, x.pede].join('|');
        return jaTem[k] ? false : (jaTem[k] = true);
      }).sort((a, b) => b.passa - a.passa || b.t - a.t).slice(0, CACA_EXEMPLOS);
      if (melhor) d.achado = { t: agora, ganho: melhor.ganho }; // para o widget
      noHist(d, {
        novos, achados: r.bons.length, pedem: r.pedem, cortes: r.cortes, segura, avisos: vai ? 1 : 0,
        melhor: melhor ? melhor.ganho + '. ' + melhor.quer + '. ' + melhor.recebe : '', etapa: vai ? 'mandando o aviso' : '',
      });
      return vai;
    });
    if (manda) {
      const n = novoAviso('tt-caca-' + manda.id, manda.quer, manda.recebe + '. Ganho: ' + manda.ganho);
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

// Lê, espera e lê de novo enquanto o iOS deixar, e publica o próximo da fila quando os 15 min passam.
// Relê os arquivos a cada batida: ele pode desligar no meio.
async function cacarSeguido(trava) {
  const ini = Date.now();
  const estado = () => objeto(ler('estado'));
  const ativo = () => {
    const f = lerFila();
    return estado().cacar === true || (f.ligada && !!escolherAd(f.itens).item);
  };
  if (!ativo() || !trava.renovar()) return;
  mudar('cacadas', (d) => { d.runs = lista(d.runs).concat([{ ini, ult: ini, n: 0, fim: '' }]).slice(-20); });
  const anotar = (x) => mudar('cacadas', (d) => { Object.assign(lista(d.runs).find((r) => r.ini === ini) || {}, x); });
  let ult = ini;
  let prox = ini;
  let n = 0;
  for (;;) {
    if (pausaAte()) return anotar({ fim: 'pausa' });
    if (!ativo()) return anotar({ fim: 'desligado' });
    const t = Date.now();
    const f = lerFila();
    const livre = f.ligada && escolherAd(f.itens).item ? adLivreEm() : 0;
    const falta = livre ? livre - t : Infinity;
    const caca = estado().cacar === true;
    if (falta <= ATALHOS_CEDO_MS) await esperarLiberar(trava, ATALHOS_CEDO_MS);
    else if (caca && t >= prox && falta > CACA_BATIDA_MS) { // perto de liberar, a leitura fica para depois
      prox = t + CACA_PASSO_MS;
      await cacar('a', objeto(estado().nunca), trava.minha);
      const h = lista(objeto(ler('cacador')).hist).slice(-1)[0];
      if (h && h.t >= t && h.ads != null) n++;
    } else {
      trava.renovar(TRAVA_ESPERA_MS);
      await esperar(Math.max(Math.min(CACA_BATIDA_MS, falta - ATALHOS_CEDO_MS + 1000, caca && prox > t ? prox - t : Infinity), 100));
    }
    const agora = Date.now();
    if (agora - ult > CACA_PARADO_MS || !trava.renovar()) return anotar({ n, fim: 'congelou', volta: agora });
    ult = agora;
    anotar({ ult, n });
    if (agora - ini >= CACA_MAX_MS) return anotar({ fim: 'completa' });
    // Pode levar mais de 1 min: aqui quem diz se o iOS congelou é a trava.
    await publicarFila(trava).catch((e) => anotarErro('fila de anúncios', e));
    if (!trava.renovar()) return anotar({ fim: 'congelou', volta: Date.now() });
    ult = Date.now();
    anotar({ ult });
  }
}

const cacadaViva = (r) => !r.fim && Date.now() - r.ult <= CACA_PARADO_MS;
function linhaCacada(r) {
  return duracao(r.ult - r.ini) + ', ' + r.n + (r.n === 1 ? ' leitura' : ' leituras') + (cacadaViva(r) ? ', ainda rodando'
    : { completa: ', foi até o fim', pausa: ", parou na pausa do Rolimon's", desligado: ', você desligou', congelou: ', depois o iOS congelou até ' + horaCurta(r.volta) }[r.fim] || ', depois o iOS encerrou');
}

// Por atualização: no máximo um anúncio e uma leitura, com tempo curto. O desenho vem depois, em qualquer caso.
// cofrewidget.json: { l: [{ t, r: o Keychain abriu?, q: o que fez ou por que pulou }] }.
async function rodarNoWidget() {
  const t = Date.now();
  mudar('cofrewidget', (d) => { d.l = lista(d.l).concat([{ t, r: cofreAbre(), q: 'o iOS parou no meio' }]).slice(-40); });
  const fiz = [];
  const anotar = () => mudar('cofrewidget', (d) => { Object.assign(lista(d.l).find((x) => x.t === t) || {}, { q: limparTexto(fiz.join('; ')).slice(0, 300) }); });
  let trava = null;
  let noTempo = true;
  try {
    if (pausaAte()) return void fiz.push("pulou: Rolimon's em pausa até " + hora(pausaAte()));
    trava = pegarTrava('w');
    if (!trava) {
      widgetTravado = true;
      return void fiz.push('pulou: ' + ({ a: 'Atalhos rodando', b: 'leitura pelo botão', t: 'testes rodando', f: 'o TT aberto estava publicando' }[objeto(ler('trava')).o] || 'outro widget rodando'));
    }
    await esperarLiberar(trava, WIDGET_CEDO_MS);
    trava.renovar();
    const ini = Date.now();
    const tentou = await publicarFila(trava).catch((e) => {
      anotarErro('fila no widget', e);
      return false;
    });
    const f = lerFila();
    fiz.push(tentou ? 'tentou publicar' : 'não publicou: ' + (objeto(f.pulou).t >= t ? f.pulou.m : !f.ligada ? 'fila desligada' : adLivreEm() ? 'só às ' + hora(adLivreEm()) : 'nenhum anúncio ligado'));
    const est = objeto(ler('estado'));
    if (est.cacar !== true) return void fiz.push('não caçou: caçador desligado');
    if (Date.now() - ini > WIDGET_SOBRA_MS) return void fiz.push('não caçou: sem tempo');
    if (!trava.renovar()) return void fiz.push('não caçou: o iOS congelou');
    const r = await Promise.race([cacar('w', objeto(est.nunca), () => noTempo && trava.minha()), esperar(WIDGET_MAX_MS)]);
    fiz.push('caçada: ' + (r || 'passou do tempo'));
  } finally {
    noTempo = false;
    if (trava) trava.soltar();
    anotar();
  }
}
// O TT mede sozinho o que falta provar no widget.
const provasWidget = () => ({
  cacou: lista(objeto(ler('cacador')).hist).some((h) => h.o === 'w' && h.novos != null && !h.erro),
  publicou: lista(lerFila().hist).some((h) => h.o === 'w' && h.r === 'sim'),
});

// Atalhos: pode ser chamado muitas vezes seguidas (ao abrir um app, por exemplo). Com outra execução viva, sai na hora.
async function rodarNoAtalhos() {
  const pular = () => mudar('cacadas', (d) => { d.pulou = (Number(d.pulou) || 0) + 1; });
  let trava = pegarTrava('a');
  // O widget e a fila com o TT aberto seguram a trava por poucos segundos: vale esperar.
  for (let k = 0; !trava && k < 21 && /^[wf]$/.test(objeto(ler('trava')).o); k++) {
    await esperar(1000);
    trava = pegarTrava('a');
  }
  if (!trava) return pular();
  try {
    await publicarFila(trava).catch((e) => anotarErro('fila de anúncios', e));
    await cacarSeguido(trava);
  } finally {
    trava.soltar();
  }
}

const amostra = (x) => String(JSON.stringify(x)).slice(0, 200);
function lerJson(texto) {
  try {
    return JSON.parse(texto);
  } catch (e) {
    throw new Error('não veio JSON');
  }
}

// ---------- Rodar todos os testes ----------
// Só dados públicos. T: { vale() (ainda pode seguir; renova a trava), etapa(texto) (grava antes de começar), procura }.
async function pedirTeste(T, url, segundos) {
  const texto = await pedirRede(url, segundos, T.vale);
  if (texto === null) throw new Error('parou no meio');
  return texto;
}

async function testeValues(T) {
  const j = lerJson(await pedirTeste(T, 'https://api.rolimons.com/items/v3/itemdetails', 20));
  const p = objeto(j); // assets e bundles vêm na raiz
  // [id, linha] de lista ou de objeto por id.
  const pares = (x) => (Array.isArray(x) ? x.map((l) => [String(Array.isArray(l) ? l[0] : objeto(l).id || objeto(l).assetId), l]) : Object.keys(objeto(x)).map((id) => [id, x[id]]));
  const assets = pares(p.assets);
  const bundles = pares(p.bundles);
  if (!assets.length && !bundles.length) throw new Error('sem assets nem bundles. Campos: ' + Object.keys(p).join(', ').slice(0, 100));
  // Em que campo está o value: o que mais bate com o v2 salvo.
  const conta = {};
  let n = 0;
  for (const [id, l] of assets) {
    const v = Number(lista(TH.catalogo[id])[3]);
    if (!(v > 0) || !l || typeof l !== 'object') continue;
    n++;
    for (const k of Object.keys(l)) if (Number(l[k]) === v) conta[k] = (conta[k] || 0) + 1;
  }
  const campo = Object.keys(conta).sort((a, b) => conta[b] - conta[a])[0];
  const comValue = campo === undefined ? 0 : bundles.filter(([, l]) => l && Number(l[campo]) > 0).length;
  return {
    texto: assets.length + ' assets e ' + bundles.length + ' bundles. ' + (n ? 'Value igual ao v2 em ' + (campo === undefined ? 0 : conta[campo]) + ' de ' + n : 'Sem v2 salvo para comparar') +
      (campo === undefined ? '' : ' (campo ' + campo + '). Bundles com value: ' + comValue),
    amostras: ['asset ' + amostra(assets[0]), 'bundle ' + amostra(bundles[0])],
  };
}

// Conta pessoas, não anúncios: quem repete o mesmo anúncio não pesa mais.
async function testeProcura(T) {
  const j = lerJson(await pedirTeste(T, URL_LISTA, 15));
  const ads = lista(j && j.trade_ads).map(lerAnuncio).filter(Boolean);
  if (!ads.length) throw new Error('a lista de anúncios veio vazia');
  const quem = {};
  for (const ad of ads) if (ad.u !== TH.eu) for (const id of ad.pede) (quem[id] = quem[id] || {})[ad.u] = 1;
  const todos = Object.keys(quem).map((id) => ({ id, n: Object.keys(quem[id]).length })).sort((a, b) => b.n - a.n);
  const meus = todos.filter((x) => TH.meus[x.id]);
  T.procura = { todos, meus };
  const nomes = (l) => l.map((x) => descreverItem(x.id).nome + ' (' + x.n + ')').join(', ');
  return { texto: ads.length + ' anúncios. Seus mais pedidos: ' + (nomes(meus.slice(0, 5)) || 'nenhum') + '. De todos: ' + nomes(todos.slice(0, 5)) };
}

// O downgrade dele: 1 item seu que pedem por 2 que também pedem, de +5% a +12%.
async function testeSugestao(T) {
  if (!T.procura) throw new Error('precisa do teste de procura');
  if (!T.procura.meus.length) return { texto: 'Ninguém está pedindo item seu agora' };
  const bons = T.procura.todos.filter((x) => {
    const l = lista(TH.catalogo[x.id]);
    return !TH.uaids[x.id] && Number(l[3]) > 0 && l[7] !== 1 && l[8] !== 1 && Number(l[5]) >= 2;
  }).slice(0, 150).map((x) => Object.assign(descreverItem(x.id), { n: x.n }));
  for (const x of T.procura.meus.slice(0, 10)) {
    const meu = descreverItem(x.id);
    const v = valorDe(meu);
    let melhor = null;
    for (let a = 0; a < bons.length; a++) {
      for (let b = a + 1; b < bons.length; b++) {
        const soma = bons[a].value + bons[b].value;
        if (soma < v * 1.05 || soma > v * 1.12) continue;
        if (!melhor || bons[a].n + bons[b].n > melhor.n) melhor = { a: bons[a], b: bons[b], soma, n: bons[a].n + bons[b].n };
      }
    }
    if (melhor) {
      return { texto: 'Dê ' + meu.nome + ' (' + fmtNum(v) + ', ' + x.n + ' pedem), peça ' + melhor.a.nome + ' + ' + melhor.b.nome + ' (' + fmtNum(melhor.soma) + ', ' + textoPct(((melhor.soma - v) / v) * 100) + ')' };
    }
  }
  return { texto: 'Nenhum par de itens pedidos fechou de +5% a +12% com os seus' };
}

// Mediana do preço por venda: cada dia pesa pelo número de vendas.
function medianaVendas(s) {
  const campos = Object.keys(s).filter((k) => Array.isArray(s[k]));
  const cT = campos.find((k) => /time|date/i.test(k));
  const cP = campos.find((k) => /price/i.test(k));
  const cV = campos.find((k) => k !== cP && /volume|quantity|count/i.test(k));
  if (!cT || !cP) throw new Error('campos das vendas: ' + (campos.join(', ').slice(0, 120) || 'nenhum'));
  const dias = [];
  let total = 0;
  s[cT].forEach((t, k) => {
    const preco = Number(s[cP][k]);
    const n = cV ? Number(s[cV][k]) || 0 : 1;
    if (msDe(t) < Date.now() - 30 * DIA || !(preco > 0) || !(n > 0)) return;
    dias.push([preco, n]);
    total += n;
  });
  dias.sort((a, b) => a[0] - b[0]);
  let soma = 0;
  const meio = dias.find((d) => (soma += d[1]) >= total / 2);
  return { mediana: meio ? meio[0] : 0, vendas: total };
}

async function testeProjected(T) {
  const itens = Object.keys(TH.meus).map(descreverItem).filter((i) => i.rap > 0)
    .sort((a, b) => Number(b.projected) - Number(a.projected) || valorDe(b) - valorDe(a)).slice(0, 5);
  if (!itens.length) throw new Error('sem itens seus livres');
  const L = [];
  let lidos = 0;
  let iguais = 0;
  for (let k = 0; k < itens.length; k++) {
    const i = itens[k];
    T.etapa(k + 1 + ' de ' + itens.length);
    try {
      const m = medianaVendas(objeto(lerVariavel(await pedirTeste(T, 'https://www.rolimons.com/item/' + encodeURIComponent(i.id), 20), 'sales_data')));
      if (m.vendas < 3) {
        L.push(i.nome + ': só ' + m.vendas + ' vendas em 30 dias, não dá para dizer');
        continue;
      }
      const nosso = i.rap > m.mediana * 1.5;
      lidos++;
      if (nosso === i.projected) iguais++;
      L.push(i.nome + ': RAP ' + fmtNum(i.rap) + ', mediana ' + fmtNum(m.mediana) + ' em ' + m.vendas + ' vendas (' + (i.rap / m.mediana).toFixed(2).replace('.', ',') + 'x). Conta: ' +
        (nosso ? 'projected' : 'normal') + ". Rolimon's: " + (i.projected ? 'projected' : 'normal'));
    } catch (e) {
      if (pausaAte() || !T.vale() || (e && e.message) === SEM_INTERNET) throw e;
      L.push(i.nome + ': ' + ((e && e.message) || e));
    }
  }
  if (!lidos) throw new Error('nenhum item deu para medir. ' + L.join('; ').slice(0, 400));
  return { texto: "Igual ao Rolimon's em " + iguais + ' de ' + lidos + ' medidos', amostras: L };
}

// O formato não tem documentação oficial: hora, item e preço são achados pelos valores.
async function testeOfertas(T) {
  const vistas = {};
  const novas = [];
  let nota = '';
  for (let k = 0; k < 3; k++) {
    T.etapa('leitura ' + (k + 1) + ' de 3');
    for (const fim = Date.now() + (k ? MIN : 0); Date.now() < fim;) {
      await esperar(Math.min(fim - Date.now(), 20000));
      if (!T.vale()) throw new Error('parou no meio');
    }
    try {
      const j = objeto(lerJson(await pedirTeste(T, 'https://api.rolimons.com/market/v1/dealactivity', 15)));
      const l = lista(Object.keys(j).map((c) => j[c]).filter(Array.isArray).sort((a, b) => b.length - a.length)[0]).filter((x) => x && typeof x === 'object');
      let n = 0;
      for (const x of l) {
        const chave = JSON.stringify(x);
        if (!vistas[chave]) {
          vistas[chave] = x;
          n++;
        }
      }
      novas.push(n + ' de ' + l.length);
    } catch (e) {
      if (!k) throw e;
      nota = '. Parou na leitura ' + (k + 1) + ': ' + ((e && e.message) || e);
      break;
    }
  }
  const linhas = Object.keys(vistas).map((c) => vistas[c]);
  if (!linhas.length) throw new Error('a lista veio vazia');
  const campos = Object.keys(linhas[0]);
  const quantas = (c, vale) => linhas.filter((x) => vale(x[c], x)).length;
  const maisBate = (cs, vale) => cs.map((c) => [c, quantas(c, vale)]).filter((x) => x[1] >= linhas.length * 0.6).sort((a, b) => b[1] - a[1]).map((x) => x[0])[0];
  const cHora = maisBate(campos, (v) => msDe(v) > Date.now() - 60 * DIA && msDe(v) < Date.now() + HORA);
  const cItem = maisBate(campos.filter((c) => c !== cHora), (v) => typeof v !== 'object' && Array.isArray(TH.catalogo[v]));
  const razao = (v, x) => Number(v) / valorDe(descreverItem(x[cItem]));
  const cPreco = cItem === undefined ? undefined : maisBate(campos.filter((c) => c !== cHora && c !== cItem), (v, x) => razao(v, x) > 0.2 && razao(v, x) < 5);
  const horas = cHora === undefined ? [] : linhas.map((x) => msDe(x[cHora])).filter((t) => t > 0).sort((a, b) => a - b);
  const abaixo = cPreco === undefined ? 0 : quantas(cPreco, (v, x) => razao(v, x) > 0 && razao(v, x) <= 0.8);
  return {
    texto: 'Novas por leitura: ' + novas.join('; ') + '. ' + (horas.length ? 'Cobrem ' + duracao(horas[horas.length - 1] - horas[0]) : 'Sem campo de hora') + '. ' +
      (cPreco === undefined ? 'Não achei o campo do preço' : '20% ou mais abaixo do value ou RAP: ' + abaixo + ' de ' + linhas.length) + nota,
    amostras: ['Palpite dos campos: hora ' + cHora + ', item ' + cItem + ', preço ' + cPreco].concat(linhas.slice(0, 3).map(amostra)),
  };
}

// Por último: se o app fechar aqui, os outros resultados já estão gravados, e a etapa diz com quantas fotos foi.
const fotosSalvas = () => Object.keys(TH.fotos).map((id) => String(objeto(TH.fotos[id]).url)).filter((u) => /^https:\/\//.test(u) && /\/420\/420\//.test(u));
async function testeFotos(T) {
  const urls = fotosSalvas();
  const L = [];
  for (const n of [20, 60, 120]) {
    if (urls.length < n) {
      L.push(n + ' fotos: só há ' + urls.length + ' salvas');
      break;
    }
    if (!T.vale()) throw new Error('parou no meio. ' + L.join('; '));
    T.etapa(n + ' fotos');
    const wv = new WebView();
    await Promise.race([Promise.resolve(wv.loadHTML('<!doctype html><title>Fotos</title><body></body>')), esperar(10000)]);
    const js = '(function(){var U=' + serializar(urls.slice(0, n)) + ',t=Date.now(),ok=0,f=0;' +
      'function fim(){if(ok+f===U.length)completion({ok:ok,f:f,ms:Date.now()-t});}' +
      'U.forEach(function(u){var i=new Image();i.width=150;i.src=u;document.body.appendChild(i);i.decode().then(function(){ok++;fim();},function(){f++;fim();});});})();';
    const r = await Promise.race([Promise.resolve(wv.evaluateJavaScript(js, true)).catch((e) => ({ erro: (e && e.message) || String(e) })), esperar(40000)]);
    await esperar(2000);
    const viva = await Promise.race([Promise.resolve(wv.evaluateJavaScript('document.images.length', false)).catch(() => null), esperar(5000)]);
    const bom = !!r && !r.erro && !r.f && Number(viva) === n;
    L.push(n + ' fotos: ' + (!r ? 'não terminou em 40 s' : r.erro ? r.erro : r.ok + ' abriram em ' + r.ms + ' ms' + (r.f ? ', ' + r.f + ' falharam' : '')) + ', página ' + (Number(viva) === n ? 'viva' : 'sem resposta'));
    await Promise.race([Promise.resolve(wv.loadHTML('')).catch(() => null), esperar(3000)]); // solta a memória
    if (!bom) break;
  }
  return { texto: L.join('; ') };
}

const BATERIA = [
  { nome: 'Values v3', fn: testeValues, rede: true },
  { nome: 'Procura', fn: testeProcura, rede: true },
  { nome: 'Anúncio sugerido', fn: testeSugestao },
  { nome: 'Projected próprio', fn: testeProjected, rede: true },
  { nome: 'Ofertas', fn: testeOfertas, rede: true },
  { nome: 'Fotos na tela', fn: testeFotos, pode: () => fotosSalvas().length >= 20 },
];

async function rodarTestes(continua, mostrar) {
  if (TH.falta === 'tudo') return 'Abra o Trade Helper primeiro';
  if (pausaAte()) return "Rolimon's em pausa até " + hora(pausaAte());
  let trava = pegarTrava('t');
  if (!trava) return 'O caçador está rodando. Tente em 2 min.';
  const vez = BATERIA.filter((b) => !b.pode || b.pode());
  const R = { t: Date.now(), fim: 0, fechou: false, itens: vez.map((b) => ({ nome: b.nome, st: '', texto: '', amostras: [], etapa: '' })) };
  let x = null;
  const T = {
    vale: () => {
      if (!continua()) return false;
      if (trava.renovar()) return true;
      const nova = pegarTrava('t'); // o iPhone dormiu e a trava venceu
      if (nova) trava = nova;
      return !!nova;
    },
    etapa: (s) => {
      x.etapa = s;
      gravar('testes', R);
      mostrar();
    },
    procura: null,
  };
  let semRede = '';
  try {
    for (let k = 0; k < vez.length && continua(); k++) {
      const b = vez[k];
      x = R.itens[k];
      if (b.rede && !semRede && pausaAte()) semRede = "Rolimon's em pausa";
      if (!semRede && !T.vale()) semRede = 'o caçador começou a rodar';
      if (b.rede && semRede) {
        Object.assign(x, { st: 'pulou', texto: semRede });
        continue;
      }
      x.st = 'rodando';
      T.etapa('');
      const ini = Date.now();
      try {
        Object.assign(x, await b.fn(T), { st: 'ok' });
      } catch (e) {
        const m = limparTexto((e && e.message) || e).slice(0, 500);
        Object.assign(x, { st: 'falhou', texto: m });
        if (m === SEM_INTERNET) semRede = m;
      }
      x.ms = Date.now() - ini;
      gravar('testes', R);
    }
    if (!continua()) R.fechou = true;
    else R.fim = Date.now();
    gravar('testes', R);
  } finally {
    trava.soltar();
  }
  return 'Testes prontos: ' + R.itens.filter((i) => i.st === 'ok').length + ' de ' + vez.length;
}

function estadoTestes() {
  const d = objeto(ler('testes'));
  const k = lista(d.itens).findIndex((i) => i.st === 'rodando');
  return {
    andando: ANDANDO.testes ? (k < 0 ? 'Começando' : k + 1 + ' de ' + d.itens.length + ': ' + d.itens[k].nome + (d.itens[k].etapa ? ', ' + d.itens[k].etapa : '')) : null,
    feito: !!d.fim,
  };
}

function relatorioTestes() {
  const d = objeto(ler('testes'));
  const L = ['', 'Todos os testes: ' + (!d.t ? 'não rodaram' : diaHora(d.t) + (d.fim ? ', ' + duracao(d.fim - d.t) : ', não terminou'))];
  for (const i of lista(d.itens)) {
    const st = i.st === 'rodando' ? (ANDANDO.testes ? 'rodando' : d.fechou ? 'parou, você fechou o TT' : 'o app fechou sozinho aqui') + (i.etapa ? ' (' + i.etapa + ')' : '')
      : { ok: 'ok', falhou: 'falhou', pulou: 'não rodou' }[i.st] || 'não chegou a rodar';
    L.push('- ' + i.nome + ': ' + st + (i.ms ? ', ' + duracao(i.ms) : '') + (i.texto ? '. ' + i.texto : ''));
    for (const a of lista(i.amostras)) L.push('  ' + String(a).slice(0, 250));
  }
  return L;
}

function estadoLab(est) {
  const c = objeto(ler('cacador'));
  const hist = lista(c.hist).slice(-6).reverse().map((h) => ({
    hora: horaCurta(h.t), o: CACA_ORIGENS[h.o], texto: linhaCaca(h), melhor: h.melhor || '',
    net: h.net === 1 ? 'internet ok, ' + h.ms + ' ms' : h.net === 0 ? 'sem internet' : '',
  }));
  const r = lista(objeto(ler('cacadas')).runs).slice(-1)[0];
  return {
    caca: {
      ligado: est.cacar, andando: !!ANDANDO.cacarAgora, hist, hoje: objeto(c.dia).d === new Date().toDateString() ? c.dia.n : 0, max: CACA_AVISOS_DIA,
      seguida: r ? { hora: horaCurta(r.ini), texto: linhaCacada(r), viva: cacadaViva(r) } : null,
    },
  };
}

// Sem nome de outras pessoas.
function relatorioLab(est) {
  const c = objeto(ler('cacador'));
  const L = ['', 'Caçador: ' + (est.cacar ? 'ligado' : 'desligado') + ', regra +' + CACA_PCT + '% e +' + CACA_VALUE + ', freio ' + CACA_FREIO + 'x'];
  const hist = lista(c.hist);
  const cortes = (l) => {
    const soma = (f) => l.reduce((s, h) => s + (f(h) || 0), 0);
    const m = Object.keys(CORTES).map((k) => [CORTES[k], soma((h) => objeto(h.cortes)[k])]).filter((x) => x[1]).map((x) => x.join(' '));
    return soma((h) => h.pedem) + ' pedem item seu' + (m.length ? '; cortes: ' + m.join(', ') : '');
  };
  if (hist.length) {
    L.push('- Últimas ' + hist.length + ' execuções: ' + hist.reduce((s, h) => s + (h.avisos || 0), 0) + ' avisos');
    const novas = hist.filter((h) => h.pedem != null); // antes da rodada 8 contava a lista inteira
    if (novas.length) L.push('- Em ' + novas.length + ' leituras (o mesmo anúncio pode contar de novo): ' + cortes(novas));
  }
  for (const o of Object.keys(CACA_ORIGENS)) L.push('- ' + CACA_ORIGENS[o] + ': ' + resumoOrigem(hist.filter((h) => h.o === o)));
  for (const h of hist.slice(-30)) {
    L.push('- ' + diaHora(h.t) + ' ' + CACA_ORIGENS[h.o] + (h.app ? ' (com o app aberto)' : '') + ': ' +
      (h.net === 1 ? 'internet ok, ' + h.ms + ' ms, ' : h.net === 0 ? 'sem internet, ' : '') + (h.ads != null && (h.erro || h.etapa) ? h.ads + ' anúncios, ' : '') + linhaCaca(h) +
      (h.pedem != null ? '. ' + cortes([h]) : '') + (h.melhor ? '. Melhor: ' + h.melhor.slice(0, 200) : ''));
  }
  const g = objeto(ler('cacadas'));
  L.push('', 'Caçar seguido: ' + (lista(g.runs).length ? '' : 'não rodou') + (g.pulou ? ' ' + g.pulou + ' execuções saíram na hora, com outra rodando' : ''));
  for (const r of lista(g.runs)) L.push('- ' + diaHora(r.ini) + ': ' + linhaCacada(r));
  // O TT não sabe se o iPhone estava bloqueado: a hora ajuda a dizer.
  const k = lista(objeto(ler('cofrewidget')).l);
  const p = provasWidget();
  L.push('', 'Widget: já caçou, ' + (p.cacou ? 'sim' : 'não') + '; já publicou, ' + (p.publicou ? 'sim' : 'não') + (k.length ? '' : '; não rodou'));
  for (const x of k) L.push('- ' + diaHora(x.t) + ': Keychain ' + x.r + (x.q ? '; ' + limparTexto(x.q) : ''));
  const ex = lista(c.exemplos);
  L.push('', 'Cortados que pedem item seu, até ' + CACA_EXEMPLOS + ' exemplos:' + (ex.length ? '' : ' nenhum até agora'));
  for (const x of ex) {
    L.push('- ' + diaHora(x.t) + ', ' + CORTES[x.corte] + '. Tags: ' + (x.tags || 'nenhuma') + '. Dá ' + (x.da || 'nada') + '. Pede ' + x.pede + '. Ganho ' +
      (x.ganho || 'sem conta (projected ou sem preço)') + (x.passa ? ', passaria sem o corte' : ''));
  }
  return L;
}

function resumoOrigem(hist) {
  if (!hist.length) return 'nenhuma execução';
  const lidas = hist.filter((h) => h.novos != null);
  const vaos = hist.slice(1).map((h, k) => h.t - hist[k].t).sort((a, b) => a - b);
  return hist.length + ' execuções, ' + hist.filter((h) => h.net === 1).length + ' com internet, ' +
    hist.filter((h) => h.etapa && Date.now() - h.t > MIN).length + ' cortadas pelo iOS' +
    (lidas.length ? ', ' + Math.round(lidas.reduce((s, h) => s + h.novos, 0) / lidas.length) + ' anúncios novos por leitura' : '') +
    (vaos.length ? ', intervalo comum ' + duracao(vaos[Math.floor(vaos.length / 2)]) + ', de ' + duracao(vaos[0]) + ' a ' + duracao(vaos[vaos.length - 1]) : '');
}

// ---------- 6. Trade ad pelo TT ----------
// A verificação do Rolimon's vive só no Keychain: daqui ela sai apenas no pedido a URL_API.
const URL_API = 'https://api.rolimons.com/';
const COFRE = typeof Keychain === 'undefined' ? null : Keychain; // o loader não passa o Keychain explicitamente
const COFRE_CHAVE = 'trade-test-rolimons';
const AD_ENTRE_MS = 15 * MIN;
const AD_FALHAS = 2; // recusas seguidas que param a fila
const AD_FILA_MAX = 20;
const AD_DIA = 60; // limite do Rolimon's (página tradeadcreate, 29/12); aqui, em 24 h corridas
const AD_TENTA_MS = HORA; // recusa pelo limite do dia, ou sem dizer qual foi
// Recusa que só pede para esperar: 'tempo' (os 15 min), 'dia' (limite do dia) ou 'duvida'. '' = outro motivo.
function tipoEspera(status, msg) {
  if (/captcha/i.test(msg)) return '';
  const dia = /daily|per day|a day|today|tomorrow|24.?h/i.test(msg);
  const min = /cooldown|too soon|recently|\bminutes?\b/i.test(msg);
  const lim = /\blimit\b|too many|exceeded/i.test(msg);
  if (dia && !min) return 'dia';
  if (min && !dia && !lim) return 'tempo';
  return dia || min || lim || status === 429 || /\bwait\b/i.test(msg) ? 'duvida' : '';
}
const AD_RAZAO = 5; // o Rolimon's recusa pedido acima de 5x a oferta
const TAGS = { any: 'Qualquer', demand: 'Demanda', rares: 'Raros', upgrade: 'Upgrade', downgrade: 'Downgrade', adds: 'Adds', robux: 'Robux', rap: 'RAP', wishlist: 'Wishlist' };

let visto = null; // última verificação lida, só na memória: limparTexto a tira mesmo se o cofre fechar depois
// { u: dono da verificação, v: valor } ou null.
function lerCofre() {
  try {
    if (!COFRE || !COFRE.contains(COFRE_CHAVE)) return null;
    const a = objeto(JSON.parse(COFRE.get(COFRE_CHAVE)));
    if (!/^[^;\s]+$/.test(a.v || '')) return null;
    visto = a.v;
    return a;
  } catch (e) {
    return null;
  }
}
// O que o cofre respondeu, sem o valor: com o iPhone bloqueado ele pode não abrir.
function comoEstaOCofre() {
  try {
    if (!COFRE) return 'não está disponível';
    if (!COFRE.contains(COFRE_CHAVE)) return 'disse que não há acesso guardado';
    COFRE.get(COFRE_CHAVE);
    return lerAcesso() ? 'abriu' : 'abriu, mas o acesso não vale para esta conta';
  } catch (e) {
    return 'não abriu: ' + limparTexto((e && e.message) || e).slice(0, 100);
  }
}
// Só se abre: o valor não é usado nem devolvido.
function cofreAbre() {
  try {
    if (!COFRE || !COFRE.contains(COFRE_CHAVE)) return 'não achou';
    return COFRE.get(COFRE_CHAVE) ? 'sim' : 'não';
  } catch (e) {
    return 'não';
  }
}
function lerAcesso() {
  const a = lerCofre();
  return a && TH.eu && a.u === TH.eu ? a.v : null;
}
function apagarAcesso() {
  pararFila('o acesso foi apagado');
  if (COFRE && COFRE.contains(COFRE_CHAVE)) COFRE.remove(COFRE_CHAVE);
}

// Todo texto que vai para arquivo, tela ou relatório passa aqui: tira a verificação e qualquer código comprido.
function limparTexto(s) {
  lerCofre();
  let t = String(s);
  if (visto) t = t.split(visto).join('***');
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
    // No anúncio, 429 com resposta do Rolimon's é pedido de espera, não bloqueio.
    const espera = status === 429 && !!o.corpo && !!j && !!tipoEspera(status, String(j.error || j.message || ''));
    const bloqueio = desafio ? 'o site pediu captcha' : (status === 429 && !espera) || status === 503 || (status === 403 && !j) ? 'bloqueio, HTTP ' + status : '';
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
  return { trade: c, falta, chave: chaveAd(est.adDou, est.adQuero, est.adTags) };
}
const chaveAd = (dou, quero, tags) => [dou, quero, tags].map((l) => l.join()).join('|');
const nomeAd = (dou, quero, tags) => dou.map((id) => descreverItem(id).nome).join(' + ') + ' por ' +
  quero.map((id) => descreverItem(id).nome).concat(tags.map((t) => TAGS[t])).join(' + ');

// Os anúncios que saíram pelo TT nas últimas 48 h, com ou sem toque: [{ t, r: sim, talvez ou enviando }]. d = tradead.json.
function lerSaidas(d) {
  let l = d.saidas;
  if (!Array.isArray(l)) {
    // Primeira vez: aproveita o que a rodada 6 anotou.
    l = lista(lerFila().hist).filter((h) => h.r !== 'nao').map((h) => ({ t: h.t, r: h.r }));
    const p = objeto(d.post);
    if (p.t && p.r !== 'nao' && !l.some((x) => Math.abs(x.t - p.t) < 5000)) l.push({ t: p.t, r: p.r });
  }
  // O anúncio da rodada 4 foi apagado pelo seguinte; sobrou o voto "Anúncio apareceu no site", dado logo depois.
  const v = objeto(objeto(objeto(ler('estado')).votos).anuncio);
  if (v.r === 'sim' && Date.now() - v.t < 2 * DIA && !l.some((x) => Math.abs(x.t - v.t) < AD_ENTRE_MS)) l = l.concat([{ t: v.t, r: 'sim' }]);
  return l.slice().sort((a, b) => a.t - b.t);
}
const em24h = (d) => lerSaidas(d).filter((x) => Date.now() - x.t < DIA);

// { ate: ms em que pode tentar (0 = já), tipo: '', 'tempo', 'dia', 'duvida' ou 'cheio' (os 60 do dia) }.
function verEspera() {
  const d = objeto(ler('tradead'));
  const p = objeto(d.post);
  const l = em24h(d);
  const cheio = l.length >= AD_DIA ? l[l.length - AD_DIA].t + DIA : 0;
  const ate = Math.max(Number(p.livre) || 0, cheio);
  if (ate <= Date.now()) return { ate: 0, tipo: '' };
  return { ate, tipo: cheio === ate ? 'cheio' : p.espera || '' };
}
const adLivreEm = () => verEspera().ate;

// Para descobrir o limite real: cada recusa, quantos havia em 24 h e quando voltou a aceitar.
// true = primeira recusa por limite desde o último anúncio aceito.
function anotarRecusa(tipo, status, msg) {
  return mudar('tradead', (d) => {
    const n = em24h(d).length;
    const l = lista(d.recusas);
    const u = l[l.length - 1];
    const ja = l.some((k) => !k.voltou && k.tipo !== 'tempo');
    if (u && !u.voltou && u.tipo === tipo && u.status === status && u.msg === msg) Object.assign(u, { vezes: u.vezes + 1, ult: Date.now(), nUlt: n });
    else l.push({ t: Date.now(), tipo, status, msg, n, vezes: 1 });
    d.recusas = l.slice(-30);
    return tipo !== 'tempo' && !ja;
  });
}

// Um anúncio por toque.
async function publicarAnuncio(est, chave) {
  relerTradeHelper(est);
  if (TH.falta === 'tudo') return 'Abra o Trade Helper primeiro';
  const a = verAnuncio(est);
  if (a.falta) return a.falta;
  if (a.chave !== chave) return 'O anúncio mudou. Veja a prévia de novo.';
  if (adLivreEm()) return 'Próximo anúncio às ' + hora(adLivreEm());
  const acesso = lerAcesso();
  if (!acesso) return "Conecte o Rolimon's primeiro";
  // Se ele também está na fila, conta como feito nesta volta.
  let antes = null;
  const naFila = (d) => lista(d.itens).find((i) => chaveDe(i) === chave);
  const x = await enviarAnuncio(est, acesso, () => mudar('fila', (d) => {
    const i = naFila(d);
    if (!i) return;
    antes = !!i.feito;
    i.feito = true;
  }), 45, 'm');
  if (x.r === 'nao' && antes === false) mudar('fila', (d) => { if (naFila(d)) naFila(d).feito = false; });
  return x.texto;
}

// Só daqui sai anúncio. A trava é gravada antes do envio: se o iOS matar no meio, os 15 min já valem.
// conferir() roda colado ao envio e cancela com erro. Devolve { r: sim, nao ou talvez, status, msg, venceu, parou, espera (tipoEspera), primeira, texto }.
// o = quem publicou (FILA_ORIGENS).
async function enviarAnuncio(est, acesso, conferir, segundos, o) {
  const x = await enviarSemAviso(est, acesso, conferir, segundos, o);
  avisoTirado = false;
  await marcarAviso(); // a hora de liberar pode ter mudado com a resposta
  return x;
}
async function enviarSemAviso(est, acesso, conferir, segundos, o) {
  const corpo = JSON.stringify({ player_id: TH.eu, offer_item_ids: est.adDou.map(Number), request_item_ids: est.adQuero.map(Number), request_tags: est.adTags });
  let saiu = false;
  let t = 0;
  let at = null; // segundos entre poder sair e sair
  const anotar = (x) => {
    mudar('tradead', (d) => {
      const outras = lerSaidas(d).filter((s) => Math.abs(s.t - t) >= 5000 && t - s.t < 2 * DIA);
      d.saidas = x.r === 'nao' ? outras : outras.concat([{ t, r: x.r, o, at }]);
      if (x.r === 'sim') for (const k of lista(d.recusas)) if (!k.voltou) Object.assign(k, { voltou: t, nVolta: em24h(d).length - 1 });
      d.post = Object.assign({}, d.post, x);
    });
    return x;
  };
  let r;
  try {
    r = await pedirRoli('tradeads/v1/createad', {
      post: true, segundos: segundos || 45, acesso, corpo,
      antes: () => {
        // De novo aqui: a tela e o Atalhos podem querer publicar juntos.
        if (adLivreEm()) throw new Error('próximo anúncio às ' + hora(adLivreEm()));
        if (conferir) conferir();
        t = Date.now();
        // Se ele ligou a fila depois de liberar, conta de quando ligou.
        const desde = Math.max(Number(objeto(objeto(ler('tradead')).post).livre) || 0, Number(lerFila().ligadaEm) || 0);
        at = desde ? Math.max(Math.round((t - desde) / 1000), 0) : null;
        anotar({ t, r: 'enviando', status: null, msg: '', espera: '', nome: nomeAd(est.adDou, est.adQuero, est.adTags), livre: t + AD_ENTRE_MS, dou: est.adDou.length, quero: est.adQuero.length, tags: est.adTags.length });
        saiu = true;
        marcarAviso().catch((e) => anotarErro('aviso', e)); // já aqui: se o iOS matar no envio, o próximo está marcado
      },
    });
  } catch (e) {
    if (!saiu) throw e;
    return Object.assign({ texto: 'Sem resposta. O anúncio pode ter saído: veja no site.' }, anotar({ r: 'talvez', msg: 'sem resposta a tempo' }));
  }
  const ok = r.status >= 200 && r.status < 300;
  if (ok && r.j && r.j.success !== false) {
    return Object.assign({ texto: 'Anúncio publicado' }, anotar({ r: 'sim', status: r.status, msg: r.msg }));
  }
  if (!r.bloqueio && (r.status >= 500 || (ok && !r.j))) {
    return Object.assign({ texto: 'Resposta estranha. O anúncio pode ter saído: veja no site.' }, anotar({ r: 'talvez', status: r.status, msg: motivoRoli(r) }));
  }
  const venceu = r.status === 401 || /verif|unauthori|not logged|log ?in|session/i.test(r.msg);
  const parou = !!r.bloqueio || /captcha/i.test(r.msg);
  const espera = venceu || parou ? '' : tipoEspera(r.status, r.msg);
  // Limite do dia ou dúvida: 1 h. Os 15 min ou bloqueio: fica a trava de 15 min. Recusado de vez: não saiu, 1 min basta.
  const x = anotar(Object.assign({ r: 'nao', status: r.status, msg: motivoRoli(r), espera },
    espera === 'dia' || espera === 'duvida' ? { livre: Date.now() + AD_TENTA_MS } : espera || parou ? {} : { livre: Date.now() + MIN }));
  const primeira = !!espera && anotarRecusa(espera, r.status, x.msg);
  if (venceu) {
    pararFila('o acesso venceu'); // antes de apagar, para o motivo certo ficar
    apagarAcesso();
  }
  return Object.assign({
    venceu, parou, primeira, texto: venceu ? 'O acesso venceu. Pegue uma frase nova.' : espera === 'tempo' ? "O Rolimon's mandou esperar: já houve um anúncio há pouco"
      : espera === 'dia' ? "O Rolimon's recusou pelo limite do dia" : 'Não publicou: ' + motivoRoli(r),
  }, x);
}

// ----- Fila de anúncios -----
// fila.json: { ligada, ligadaEm, avisar (aviso ao liberar), seq, itens: [{ id, nome, dou, quero, tags, ligado, feito, motivo }], seguidas,
//   hist: [{ t, id, nome, r, status, msg }], desligou: { t, m }, pulou: { t, m }, cofre: { t, m } }.
// A ordem dos itens é a do rodízio; "feito" é a posição na volta. Sempre por mudar(): a tela e o Atalhos mexem.
function lerFila() {
  const d = objeto(ler('fila'));
  d.itens = lista(d.itens);
  return d;
}
const chaveDe = (i) => chaveAd(i.dou, i.quero, i.tags);
const comoEst = (i) => ({ adDou: i.dou, adQuero: i.quero, adTags: i.tags });

// O primeiro ligado que falta nesta volta; se não sobrou nenhum, o primeiro ligado da volta nova.
function escolherAd(itens) {
  const on = itens.filter((i) => i.ligado);
  const falta = on.find((i) => !i.feito);
  return { item: falta || on[0] || null, volta: !falta && on.length > 0 };
}

// Rodada 6: o anúncio único vira o primeiro da fila. O arquivo antigo fica, só marcado.
function migrarFila() {
  const velho = objeto(ler('adsozinho'));
  if (ler('fila') || velho.migrou) return;
  const e = objeto(ler('estado'));
  // Ligado: vale o que ele viu na prévia. Senão, o que está montado.
  const p = velho.ligado && velho.chave ? String(velho.chave).split('|').map((s) => s.split(',').filter(Boolean)) : [e.adDou, e.adQuero, e.adTags].map((l) => lista(l).map(String));
  const [dou, quero, tags] = [p[0], p[1] || [], (p[2] || []).filter((t) => TAGS[t])];
  if (TH.falta === 'tudo') TH = lerTradeHelper(true); // para o nome
  const u = lista(velho.hist).slice(-1)[0];
  const itens = dou.length && quero.length + tags.length
    ? [{ id: '1', nome: nomeAd(dou, quero, tags), dou, quero, tags, ligado: velho.ligado === true, feito: !!u && u.r !== 'nao', motivo: '' }] : [];
  gravar('fila', {
    ligada: velho.ligado === true && itens.length > 0, seq: 1, itens, seguidas: Number(velho.seguidas) || 0,
    hist: lista(velho.hist).map((h) => Object.assign({ id: '1' }, h)), desligou: velho.desligou || null, cofre: velho.cofre || null,
  });
  // Desligado no arquivo antigo: uma execução da rodada 6 ainda aberta não publica mais.
  mudar('adsozinho', (d) => { Object.assign(d, { migrou: true, ligado: false }); });
}

// Volta ao que estava montado antes de editar.
function fecharEdicao(est) {
  const g = objeto(est.adGuardado);
  est.adDou = lista(g.dou);
  est.adQuero = lista(g.quero);
  est.adTags = lista(g.tags);
  est.adEdit = est.adGuardado = null;
}

// ----- Aviso de anúncio liberado: no máximo 1 marcado, porque o id é fixo e um novo substitui o anterior -----
const AVISO_LIVRE = 'tt-fila-livre';
let avisoTirado = false; // esta execução tirou o aviso porque ia publicar
let avisoAte = 0; // o TT foi aberto pelo toque no aviso: até quando o que sair conta como dele
const noMaximo = (p, ms) => Promise.race([p, esperar(ms)]);
const tirarAviso = () => noMaximo(Promise.all([Notification.removePending([AVISO_LIVRE]), Notification.removeDelivered([AVISO_LIVRE])]), 2000)
  .catch((e) => anotarErro('tirar aviso', e));

// Acerta o aviso com a fila de agora. jaLivre: ia publicar e não saiu, então avisa em 5 s.
async function marcarAviso(jaLivre) {
  const f = lerFila();
  if (f.avisar !== true || !f.ligada || !escolherAd(f.itens).item) return tirarAviso();
  const livre = adLivreEm() || (jaLivre ? Date.now() + 5000 : 0);
  if (!livre) return;
  await tirarAviso(); // o já entregue é de um anúncio que saiu
  const d = new Date(livre);
  if (d.getHours() >= SILENCIO[0] && d.getHours() < SILENCIO[1]) d.setHours(SILENCIO[1], 0, 0, 0);
  const n = novoAviso(AVISO_LIVRE, 'Anúncio liberado', 'Toque para publicar.');
  n.openURL = enderecoTT('?aviso=1');
  n.setTriggerDate(d);
  await noMaximo(n.schedule(), 3000).catch((e) => anotarErro('marcar aviso', e));
}

// Falta pouco para liberar: tira o aviso, confere o inventário já e espera até o segundo certo. Quem publica é publicarFila.
async function esperarLiberar(trava, maximo) {
  const f = lerFila();
  const livre = adLivreEm();
  if (!livre || livre - Date.now() > maximo || !f.ligada || !escolherAd(f.itens).item) return;
  avisoTirado = true;
  await tirarAviso();
  if (!TH.eu) TH = lerTradeHelper(true);
  if (TH.eu) await conferirPessoa(String(TH.eu), trava.minha, 4);
  await esperar(Math.max(livre - Date.now() + 200, 0));
}

function pararFila(motivo) {
  if (!lerFila().ligada) return;
  mudar('fila', (d) => {
    d.ligada = false;
    d.desligou = { t: Date.now(), m: limparTexto(motivo).slice(0, 200) };
  });
}
async function avisarFila(id, titulo, corpo) {
  const n = novoAviso(id, titulo, limparTexto(corpo).slice(0, 200));
  n.openURL = enderecoTT();
  await n.schedule();
}
async function pararEAvisar(motivo) {
  pararFila(motivo);
  await marcarAviso();
  await avisarFila('tt-fila', 'Fila de anúncios parada', motivo);
}

// livres: ids das cópias livres no inventário público, conferido agora.
function porQueNao(i, livres) {
  const meus = [];
  for (const id of Object.keys(TH.meus)) for (let k = 0; k < TH.meus[id]; k++) meus.push(id);
  if (quantosTem(livres, i.dou) < i.dou.length || quantosTem(meus, i.dou) < i.dou.length) return 'um item saiu do inventário, está em hold ou foi desmarcado';
  return verAnuncio(comoEst(i)).falta;
}

let filaEspera = 0; // nesta execução: não insiste antes desta hora depois de uma falha
// Sem toque: no máximo 1 por chamada, sempre com a trava. true = tentou enviar. No widget, tempos curtos.
async function publicarFila(trava) {
  const rapido = trava.o === 'w';
  migrarFila();
  const d0 = lerFila();
  if (!d0.ligada || !escolherAd(d0.itens).item || adLivreEm() || pausaAte() || Date.now() < filaEspera) return false;
  const pular = async (m, ms) => {
    filaEspera = Date.now() + ms;
    mudar('fila', (d) => { d.pulou = { t: Date.now(), m: limparTexto(m).slice(0, 160) }; });
    if (avisoTirado) await marcarAviso(true);
    avisoTirado = false;
    return false;
  };
  TH = lerTradeHelper(trava.o !== 'f'); // com a tela aberta, ela ainda usa as fotos e os anúncios
  // Inventário vazio pode ser dado quebrado: não desliga a fila inteira por isso.
  if (TH.falta === 'tudo' || !Object.keys(TH.meus).length) return pular('sem os dados do Trade Helper', 10 * MIN);
  const acesso = lerAcesso();
  mudar('fila', (d) => { d.cofre = { t: Date.now(), m: comoEstaOCofre() }; });
  // Pode ser só o iPhone bloqueado: não é falha nem acesso vencido, e a fila continua ligada.
  if (!acesso) return pular('o Keychain não abriu, tenta na próxima', 5 * MIN);
  // O Trade Helper pode estar fechado há dias: confere o inventário público agora.
  const eu = String(TH.eu);
  // Conferido há segundos por esperarLiberar: vale.
  if (!INV[eu] || INV[eu].erro || Date.now() - INV[eu].t > 20000) {
    delete INV[eu];
    await conferirPessoa(eu, trava.minha, rapido ? 4 : 15);
  }
  const inv = INV[eu];
  if (!inv || inv.erro) return pular('não deu para conferir o inventário: ' + (inv ? inv.erro : 'o iOS congelou'), 5 * MIN);
  const livres = [];
  for (const id of Object.keys(inv.livres)) for (let k = 0; k < inv.livres[id].length; k++) livres.push(id);

  // Quem não pode sair é desligado e a fila segue para o próximo.
  const fora = [];
  let item = null;
  for (;;) {
    item = escolherAd(lerFila().itens).item;
    const motivo = item ? porQueNao(item, livres) : '';
    if (!motivo) break;
    mudar('fila', (d) => { Object.assign(lista(d.itens).find((i) => i.id === item.id) || {}, { ligado: false, motivo }); });
    fora.push(item.nome + ': ' + motivo);
  }
  if (fora.length) await avisarFila('tt-fila-item', fora.length > 1 ? fora.length + ' anúncios desligados' : 'Anúncio desligado', fora.join('. ')).catch((e) => anotarErro('aviso da fila', e));
  if (!item) return pular('nenhum anúncio da fila pode sair', MIN);

  let t = 0;
  let x;
  const o = trava.o === 'f' && Date.now() < avisoAte ? 'n' : trava.o;
  try {
    x = await enviarAnuncio(comoEst(item), acesso, () => {
      if (!trava.renovar()) throw new Error('o iOS congelou antes do envio');
      // Marca antes de enviar: se morrer no meio, este já conta como feito.
      mudar('fila', (d) => {
        if (!d.ligada) throw new Error('você desligou antes do envio');
        const e = escolherAd(lista(d.itens));
        if (!e.item || e.item.id !== item.id || chaveDe(e.item) !== chaveDe(item)) throw new Error('a fila mudou antes do envio');
        if (e.volta) for (const i of d.itens) i.feito = false;
        e.item.feito = true;
        t = Date.now();
        d.hist = lista(d.hist).concat([{ t, id: item.id, nome: item.nome, o, r: 'enviando' }]).slice(-40);
      });
    }, rapido ? 10 : 45, o);
  } catch (e) {
    return pular((e && e.message) || e, MIN);
  }
  const seguidas = mudar('fila', (d) => {
    Object.assign(lista(d.hist).find((h) => h.t === t) || {}, { r: x.r, status: x.status || null, msg: x.msg });
    // Mandou esperar não é falha: só tenta de novo mais tarde.
    if (!x.espera) d.seguidas = x.r === 'nao' ? (Number(d.seguidas) || 0) + 1 : 0;
    const i = lista(d.itens).find((k) => k.id === item.id);
    if (i && x.r === 'nao') i.feito = false; // não saiu: continua sendo a vez dele
    return d.seguidas;
  });
  if (x.primeira) await avisarFila('tt-fila-limite', 'Fila de anúncios esperando', (x.espera === 'dia' ? 'Limite do dia no Rolimon\'s' : "O Rolimon's mandou esperar") + '. O TT tenta de novo de hora em hora.');
  if (x.r !== 'nao' || x.espera) return true;
  if (x.venceu) await pararEAvisar("O acesso do Rolimon's venceu. Pegue uma frase nova.");
  else if (x.parou) await pararEAvisar("O Rolimon's segurou: " + x.msg);
  else if (seguidas >= AD_FALHAS) await pararEAvisar(AD_FALHAS + ' falhas seguidas: ' + x.msg);
  return true;
}

// O "ao abrir um app" já dispara? 3 pulsos do Atalhos em 30 min, desde que este código foi baixado: o despertador não faz isso.
function temDisparo() {
  const em = Number(objeto(ler('codigo')).em) || 0;
  const t = lerPulsos().filter((p) => p[1] === 'a' && p[0] > em).map((p) => p[0]);
  return t.some((x, k) => t[k + 2] - x < 30 * MIN);
}
// Quantos cada um publicou desde a rodada 8, em 48 h.
function contarQuem() {
  const s = lerSaidas(objeto(ler('tradead'))).filter((x) => x.at != null);
  return ['w', 'a', 'n', 'f'].map((o) => FILA_ORIGENS[o] + ' ' + s.filter((x) => x.o === o).length).join(', ');
}

function estadoFila() {
  const d = lerFila();
  const prox = escolherAd(d.itens).item;
  const p = objeto(objeto(ler('tradead')).post);
  const pulou = objeto(d.pulou);
  return {
    ligada: d.ligada === true, andando: !!ANDANDO.filaAgora, avisar: d.avisar === true, disparo: temDisparo(), quem: contarQuem(), max: AD_FILA_MAX,
    itens: d.itens.map((i) => ({
      id: i.id, nome: i.nome, ligado: !!i.ligado, feito: !!i.feito, prox: !!prox && prox.id === i.id, motivo: i.motivo || '',
      semItem: TH.falta !== 'tudo' && i.dou.some((id) => i.dou.filter((k) => k === id).length > (TH.meus[id] || 0)),
      trade: compararLados(i.dou, i.quero), tags: i.tags,
    })),
    proximo: prox ? prox.nome : null,
    ultimo: p.t ? (p.nome ? p.nome + ', ' : '') + horaCurta(p.t) + ', ' + linhaPost(p) : null,
    pulou: d.ligada && pulou.t > (p.t || 0) ? horaCurta(pulou.t) + ', ' + pulou.m : null,
    desligou: !d.ligada && d.desligou ? d.desligou.m.replace(/\.$/, '') : null,
  };
}

function relatorioFila() {
  const d = lerFila();
  const L = ['', 'Fila de anúncios: ' + (d.ligada ? 'ligada' : 'desligada') + ', ' + d.itens.length + ' anúncios, aviso ' + (d.avisar === true ? 'ligado' : 'desligado')];
  d.itens.forEach((i, k) => L.push('- ' + (k + 1) + '. ' + i.nome + ': ' + (i.ligado ? 'ligado' : 'desligado' + (i.motivo ? ' (' + i.motivo + ')' : '')) + (i.feito ? ', feito nesta volta' : '')));
  const linha = (nome, x) => { if (x && x.t) L.push('- ' + nome + ': ' + diaHora(x.t) + ', ' + limparTexto(x.m)); };
  linha('Keychain na última tentativa', d.cofre);
  linha('Última vez em que não tentou', d.pulou);
  linha('Última parada', d.desligou);
  for (const h of lista(d.hist)) L.push('- ' + diaHora(h.t) + ' ' + (h.o ? FILA_ORIGENS[h.o] + ', ' : '') + (h.nome || 'anúncio da rodada 6') + ': ' + limparTexto(linhaPost(h)));
  return L;
}

function linhaPost(p) {
  const extra = (p.status ? ' (HTTP ' + p.status + ')' : '') + (p.msg ? ': ' + p.msg : '');
  if (p.r === 'enviando') return ANDANDO.publicar || Date.now() - p.t < MIN ? 'publicando' : 'parou no meio, talvez publicado';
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
    andando: ANDANDO.pegarFrase ? 'frase' : ANDANDO.verificar ? 'verificar' : ANDANDO.publicar ? 'publicar' : null,
    edita: est.adEdit, livreMs: adLivreEm(), espera: verEspera().tipo, em24: em24h(d).length, maxDia: AD_DIA,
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
  const s = lerSaidas(d);
  L.push('- Anúncios em 24 h: ' + em24h(d).length + ' de ' + AD_DIA + ', só os do TT' + (s.length ? '. Últimas 48 h:' : ''));
  const h = lista(lerFila().hist);
  for (const x of s) {
    const quem = x.o || objeto(h.find((k) => Math.abs(k.t - x.t) < 5000)).o; // os da rodada 7 só têm isso na fila
    L.push('  ' + diaHora(x.t) + ': ' + (FILA_ORIGENS[quem] || 'sem registro de quem publicou') + (x.at != null ? ', ' + x.at + ' s depois de liberar' : '') + (x.r === 'sim' ? '' : ' (talvez)'));
  }
  const tipos = { tempo: '15 min', dia: 'limite do dia', duvida: 'não deu para saber' };
  for (const k of lista(d.recusas)) {
    L.push('- Recusa ' + diaHora(k.t) + ', HTTP ' + k.status + ', ' + tipos[k.tipo] + ': ' + limparTexto(k.msg) + '. Havia ' + k.n + ' em 24 h' +
      (k.vezes > 1 ? '; ' + k.vezes + ' vezes, a última ' + diaHora(k.ult) + ' com ' + k.nUlt : '') +
      (k.voltou ? '; voltou a aceitar ' + diaHora(k.voltou) + ' com ' + k.nVolta : '; ainda não voltou'));
  }
  return L;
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
    testes: estadoTestes(),
    ad: estadoAd(est),
    fila: estadoFila(),
    script: Script.name(),
    aviso: aviso || null,
    ir: ir || null,
    lembrete: await verLembretes(est),
    votos,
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
  L.push('', 'Rodada ' + RODADA);
  for (const id of Object.keys(TESTES)) {
    const v = est.votos[id];
    L.push('- ' + TESTES[id] + ': ' + (v ? VOTOS[v.r] + ' (' + diaHora(v.t) + ')' : 'sem resposta'));
  }
  L.push('Já confirmados: ' + CONFIRMADOS);
  L.push(...relatorioAd());
  L.push(...relatorioFila());
  L.push(...relatorioLab(est));
  L.push(...relatorioTestes());
  L.push('', "Rolimon's: " + (pausaAte() ? 'em pausa até ' + hora(pausaAte()) + ' (' + limparTexto(objeto(ler('bloqueio')).motivo || 'pausa do Trade Helper') + ')' : 'livre'));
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
      if (!TESTES[p.id] || !VOTOS[p.r]) return {};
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

    // Fila: só entra o que está na prévia; a chave prova que é o mesmo.
    case 'salvarAd': {
      const a = verAnuncio(est);
      if (a.falta || a.chave !== p.k) return { aviso: 'O anúncio mudou. Veja a prévia de novo.' };
      const novo = { nome: nomeAd(est.adDou, est.adQuero, est.adTags), dou: est.adDou, quero: est.adQuero, tags: est.adTags, ligado: true, motivo: '' };
      const erro = mudar('fila', (d) => {
        d.itens = lista(d.itens);
        if (d.itens.some((i) => i.id !== est.adEdit && chaveDe(i) === a.chave)) return 'Este anúncio já está na fila';
        const i = d.itens.find((k) => k.id === est.adEdit);
        if (i) Object.assign(i, novo);
        else if (d.itens.length >= AD_FILA_MAX) return 'A fila já tem ' + AD_FILA_MAX;
        else {
          d.seq = (Number(d.seq) || 0) + 1;
          d.itens.push(Object.assign({ id: String(d.seq), feito: false }, novo));
        }
        return '';
      });
      if (erro) return { aviso: erro };
      const editou = !!est.adEdit;
      fecharEdicao(est);
      relerTradeHelper(est);
      salvar(est);
      return { aviso: editou ? 'Mudança salva' : 'Está na fila', ir: 'fila' };
    }
    case 'editarAd': {
      const i = lerFila().itens.find((k) => k.id === p.id);
      if (!i) return {};
      if (!est.adEdit) est.adGuardado = { dou: est.adDou, quero: est.adQuero, tags: est.adTags };
      est.adEdit = i.id;
      est.adDou = i.dou;
      est.adQuero = i.quero;
      est.adTags = i.tags;
      relerTradeHelper(est);
      salvar(est);
      return { ir: 'anunciar' };
    }
    case 'novoAd':
    case 'cancelarAd':
      if (est.adEdit) {
        fecharEdicao(est);
        relerTradeHelper(est);
        salvar(est);
      }
      return { ir: p.acao === 'novoAd' ? 'anunciar' : 'fila' };
    case 'ligarAd': {
      const i = lerFila().itens.find((k) => k.id === p.id);
      if (!i) return {};
      const meus = [];
      for (const id of Object.keys(TH.meus)) for (let k = 0; k < TH.meus[id]; k++) meus.push(id);
      const falta = i.ligado ? '' : quantosTem(meus, i.dou) < i.dou.length ? 'Tem item que não está livre' : verAnuncio(comoEst(i)).falta;
      if (falta) return { aviso: falta };
      mudar('fila', (d) => { Object.assign(lista(d.itens).find((k) => k.id === i.id) || {}, { ligado: !i.ligado, motivo: '' }); });
      return {};
    }
    case 'moverAd':
      mudar('fila', (d) => {
        const k = lista(d.itens).findIndex((i) => i.id === p.id);
        const para = k + (p.r === 'sobe' ? -1 : 1);
        if (k < 0 || para < 0 || para >= d.itens.length) return;
        d.itens.splice(para, 0, d.itens.splice(k, 1)[0]);
      });
      return {};
    case 'apagarAd':
      mudar('fila', (d) => { d.itens = lista(d.itens).filter((i) => i.id !== p.id); });
      if (est.adEdit === p.id) {
        fecharEdicao(est);
        salvar(est);
      }
      return { aviso: 'Anúncio apagado' };
    case 'ligarFila':
      if (!escolherAd(lerFila().itens).item) return { aviso: 'Ligue um anúncio primeiro' };
      if (!lerAcesso()) return { aviso: "Conecte o Rolimon's primeiro" };
      mudar('fila', (d) => { Object.assign(d, { ligada: true, ligadaEm: agora, seguidas: 0, desligou: null, pulou: null }); });
      filaEspera = 0;
      return { aviso: 'Fila ligada' };
    case 'avisoFila': {
      const liga = mudar('fila', (d) => (d.avisar = d.avisar !== true));
      return { aviso: !liga ? 'Aviso desligado' : lerFila().ligada ? 'Aviso ligado' : 'Aviso ligado. Ligue a fila também.' };
    }
    case 'pararFila':
      pararFila('você desligou');
      return { aviso: 'Tudo desligado' };

    case 'ligar':
      est.cacar = !est.cacar;
      salvar(est);
      return {};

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
  migrarFila();
  // O que está montado já entrou na fila (veio da rodada 6): começa um novo.
  const montado = chaveAd(est.adDou, est.adQuero, est.adTags);
  if (!est.adEdit && lerFila().itens.some((i) => chaveDe(i) === montado)) {
    fecharEdicao(est);
    salvar(est);
  }
  relerTradeHelper(est);
  const inicial = await montarEstado(est, ctx.aviso);
  const wv = new WebView();
  let fechada = false;
  let mostrada = false;
  // Na fila: não segura a abertura e termina antes de qualquer botão. Falhou, tenta na próxima.
  let fila = corrigirLembretes(est).catch((e) => anotarErro('corrigir lembretes', e)).then(() => marcarAviso()).catch((e) => anotarErro('aviso', e));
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
    if (/^(ligarFila|pararFila|ligarAd|apagarAd|salvarAd|apagarAcesso|avisoFila)$/.test(p.acao)) await marcarAviso();
    await rodarNaPagina('receber', await montarEstado(est, r.aviso, r.ir));
    if (r.abrir) abrirTrade(r.abrir, est.modo);
    if (p.acao === 'atualizar' || p.acao === 'ligarFila') tentarFila();
  }

  // Com o TT aberto a fila não espera o widget: liberou, sai. A página pede 'atualizar' ao zerar e a cada 30 s.
  function tentarFila() {
    const f = lerFila();
    if (fechada || ANDANDO.publicar || !f.ligada || !escolherAd(f.itens).item || adLivreEm() || pausaAte() || Date.now() < filaEspera || travada()) return;
    porFora({ acao: 'filaAgora' });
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
    cacarAgora: async () => {
      const trava = pegarTrava('b');
      if (!trava) return 'Outra leitura está rodando. Tente em 2 min.';
      try {
        return await cacar('b', est.nunca, trava.minha);
      } finally {
        trava.soltar();
      }
    },
    testes: (mostrar) => rodarTestes(() => !fechada, mostrar),
    pegarFrase: () => pegarFrase(),
    verificar: () => verificarFrase(),
    publicar: (mostrar, p) => publicarAnuncio(est, p.k),
    filaAgora: async () => {
      const trava = pegarTrava('f');
      if (!trava) return '';
      try {
        if (!(await publicarFila(trava))) return '';
        const h = lista(lerFila().hist).slice(-1)[0];
        return !h ? '' : h.r === 'sim' ? 'Anúncio publicado' : 'Fila: ' + linhaPost(h);
      } finally {
        trava.soltar();
      }
    },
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
    fila = fila.then(() => responder(p)).catch((e) => anotarErro('tela', e));
    return false;
  };

  // Carrega antes de mostrar; foto lenta não segura a abertura.
  await Promise.race([Promise.resolve(wv.loadHTML(html(inicial))).catch((e) => anotarErro('loadHTML', e)), esperar(4000)]);
  const tela = wv.present(true);
  mostrada = true;
  if (objeto(args.queryParameters).aviso) avisoAte = Date.now() + 2 * MIN;
  tentarFila();
  await tela;
  fechada = true;
  if (ANDANDO.testes) mudar('testes', (d) => { d.fechou = true; }); // foi ele, não o iOS
  // Anúncio no meio do envio: espera a resposta para gravar o resultado.
  for (let k = 0; (ANDANDO.publicar || ANDANDO.filaAgora) && k < 80; k++) await esperar(1000);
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

.faz{background:var(--lilas)}
.faz h2{font-size:28px;font-weight:900;line-height:1;letter-spacing:-.03em}
.faz .passo{display:flex;align-items:center;gap:12px;width:100%;min-height:52px;padding:8px 14px;border-radius:16px;font-weight:800;text-align:left}
.faz div.passo{background:rgba(0,0,0,.14)}
.faz .passo.ok{background:transparent;color:#000;opacity:.65}
.faz .passo:disabled{opacity:1}
.faz .passo>b{flex:none;width:20px;font-size:20px;font-weight:900;text-align:center}
.faz .voto{flex:1;margin:0}
.faz .passos{color:var(--luz)}
.mass{background:var(--menta)}
.mass h2{font-size:34px;font-weight:900;line-height:1;letter-spacing:-.03em}
.mass button{min-height:56px;border-radius:18px;font-size:18px}
.lemb{background:var(--anil)}
.t:empty{display:none}
.ad{background:var(--rosa)}
.ad h2{font-size:34px;font-weight:900;line-height:1;letter-spacing:-.03em}
.ad>button{min-height:56px;border-radius:18px;font-size:18px}
.ad .solto{min-height:44px;background:transparent;border:2px solid rgba(0,0,0,.45);color:#000;font-size:15px}
.conta{display:flex;flex-direction:column}
.conta b{font-size:52px;font-weight:900;line-height:1;letter-spacing:-.03em}
.conta.frase2 b{font-size:28px;line-height:1.1}
.adf{display:flex;flex-direction:column;gap:10px}
.adf.off .troca{opacity:.45}
.adf .linha>span{min-width:0}
.adf .chip{flex:none}
.chip.on{background:var(--menta);color:#000}
.troca{display:flex;flex-wrap:wrap;align-items:center;gap:6px;width:100%;padding:6px;text-align:left}
.parar{background:var(--laranja)}
.frase{padding:14px;border-radius:16px;background:#000;color:var(--luz);font-size:17px;overflow-wrap:anywhere;-webkit-user-select:text;user-select:text}
.tags{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}
.tags button.on{background:var(--luz);color:#000}
.caca h2{color:var(--menta);font-size:28px;font-weight:900;line-height:1.05;letter-spacing:-.03em}
.ult{display:flex;flex-direction:column;gap:4px;padding:12px 14px;border-radius:16px;background:var(--grafite)}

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
  var zerou = 0; // a contagem que já chegou ao fim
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
  function tFaca() {
    var F = S.fila;
    var ab = !!abertos.atalhos;
    var n = 0;
    // attrs vazio: linha sem botão.
    var passo = function (txt, feito, attrs) {
      n++;
      var dentro = '<b>' + (feito ? '✓' : n) + '</b><span>' + txt + '</span>';
      return attrs ? '<button type="button" class="passo' + (feito ? ' ok' : '') + '" ' + attrs + '>' + dentro + '</button>' : '<div class="passo' + (feito ? ' ok' : '') + '">' + dentro + '</div>';
    };
    var h = '<h2>Faça nesta ordem</h2>' +
      passo('Ligar o aviso de anúncio liberado', F.avisar, F.avisar ? '' : 'data-a="avisoFila"') +
      passo('Criar o disparo "ao abrir um app" no Atalhos', F.disparo, 'data-abre="atalhos" aria-expanded="' + ab + '"');
    if (ab) {
      h += '<div class="passos"><ol><li>No app Atalhos, toque em Automação e depois em +.</li>' +
        '<li>Escolha App. Em Escolher, marque os apps que você mais abre, menos o Scriptable.</li>' +
        '<li>Deixe marcado só Está Aberto.</li>' +
        '<li>Marque Executar Imediatamente e deixe Notificar ao Executar desligado.</li>' +
        '<li>Adicione a ação Run Script, do Scriptable, e escolha o script ' + e(S.script) + '.</li>' +
        '<li>Desligue Abrir ao Executar e Mostrar ao Executar.</li></ol></div>';
    }
    return h + passo('Usar o iPhone por 1 hora<br><span class="mini">' + (F.ligada ? F.quem : 'A fila está desligada: ligue abaixo') + '.</span>', false, '') +
      passo('Copiar o relatório', false, 'data-a="copiar"');
  }
  // Um passo por vez: pegar a frase, pôr na bio, conferir. Vazio quando já está conectado.
  function conectar() {
    var a = S.ad;
    var h = '';
    var parado = a.andando ? ' disabled' : '';
    if (!a.cofre) return h + '<p>O TT não alcança o cofre do iPhone, onde o acesso ficaria guardado. Copie o relatório e mande no chat.</p>';
    if (!a.eu) return h + '<p>Abra o Trade Helper primeiro. O TT usa o seu perfil de lá.</p>';
    if (a.conectado) return '';
    if (!a.frase) {
      h += "<p>O Rolimon's confere que a conta é sua com uma frase na bio. O TT não entra na sua conta do Roblox.</p>" +
        '<button type="button" data-a="pegarFrase"' + parado + '>' + (a.andando === 'frase' ? 'Pegando…' : 'Pegar a frase') + '</button>';
    } else {
      h += '<p>Cole esta frase na bio do seu perfil do Roblox e salve. Depois volte aqui.</p><div class="frase">' + e(a.frase) + '</div>' +
        '<button type="button" data-a="copiarFrase">Copiar a frase</button>' +
        '<button type="button" data-a="verificar"' + parado + '>' + (a.andando === 'verificar' ? 'Conferindo…' : 'Já coloquei') + '</button>' +
        '<button type="button" class="solto" data-a="pegarFrase"' + parado + '>Trocar a frase (esta deixa de valer)</button>';
    }
    return h + (a.falha ? '<p><b>Não deu:</b> ' + e(a.falha) + '</p>' : '');
  }
  function tTradeAd() {
    return "<h2>Acesso ao Rolimon's</h2>" +
      (!S.ad.conectado ? '<p>Desconectado.</p>' : abertos.apagar ? '<div class="dupla"><button type="button" data-a="apagarAcesso">Apagar mesmo</button><button type="button" data-abre="apagar">Manter</button></div>'
        : '<button type="button" class="solto" data-abre="apagar">Apagar acesso</button>');
  }
  // ----- Fila de anúncios -----
  // O relogio() preenche a .conta, de segundo em segundo.
  function topoFila() {
    var F = S.fila;
    return '<div class="conta" role="timer"><span></span><b></b></div>' +
      '<p>Anúncios hoje: <b>' + S.ad.em24 + ' de ' + S.ad.maxDia + '</b></p>' +
      (S.ad.espera ? '<p>' + {
        tempo: "Já houve um anúncio há pouco, talvez feito fora do TT. O TT não sabe quanto falta e só tenta de novo depois das " + S.ad.livre + '.',
        dia: "O Rolimon's recusou pelo limite do dia. O TT tenta o mesmo anúncio de hora em hora.",
        duvida: "O Rolimon's mandou esperar, sem dizer por quê. O TT tenta o mesmo anúncio de hora em hora.",
        cheio: 'Os ' + S.ad.maxDia + ' do dia já saíram. O TT espera abrir vaga.'
      }[S.ad.espera] + '</p>' : '') +
      (!F.ligada && F.desligou ? '<p><b>Fila parada:</b> ' + e(F.desligou) + '.</p>' : '') +
      '<div class="mini">' + (F.proximo ? '<p>Próximo: ' + e(F.proximo) + '</p>' : '') + (F.ultimo ? '<p>Último: ' + e(F.ultimo) + '</p>' : '') +
      (F.pulou ? '<p>Não tentou: ' + e(F.pulou) + '</p>' : '') + '</div>';
  }
  function chaveFila(classe) {
    return S.fila.ligada ? '<button type="button" class="grande ' + classe + '" data-a="pararFila">Desligar tudo</button>'
      : '<button type="button" class="grande" data-a="ligarFila"' + (S.fila.proximo ? '' : ' disabled') + '>Ligar a fila</button>';
  }
  function tResumoFila() {
    var h = '<h2>Fila de anúncios</h2>';
    var falta = conectar();
    if (falta) return h + falta;
    var n = S.fila.itens.length;
    if (!n) return h + '<p>Monte vários anúncios e o TT publica um de cada vez.</p><button type="button" data-ir="fila">Montar a fila</button>';
    return h + topoFila() + chaveFila('') + '<button type="button" class="solto" data-ir="fila">Ver a fila (' + n + ')</button>';
  }
  function cartaoAd(x, k, n) {
    var ab = !!abertos['ad' + x.id];
    var id = ' data-id="' + e(x.id) + '"';
    var estado = !x.ligado ? 'Desligado' + (x.motivo ? ': ' + e(x.motivo) : '') : x.semItem ? 'Tem item que não está livre' : x.prox ? 'Próximo' : x.feito ? '✓ Feito nesta volta' : 'Esperando a vez';
    return '<div class="lado adf' + (x.ligado ? '' : ' off') + '"><div class="linha"><span class="mini ' + (!x.ligado || x.semItem ? 'risco' : x.prox ? 'verde' : 'cinza') + '"><b>' + (k + 1) + '.</b> ' + estado + '</span>' +
      '<button type="button" class="chip' + (x.ligado ? ' on' : '') + '" data-a="ligarAd"' + id + ' aria-pressed="' + x.ligado + '">' + (x.ligado ? 'Ligado' : 'Desligado') + '</button></div>' +
      '<button type="button" class="troca" data-abre="ad' + e(x.id) + '" aria-expanded="' + ab + '" aria-label="' + (ab ? 'Fechar ' : 'Abrir ') + e(x.nome) + '">' + x.trade.dou.itens.map(foto).join('') +
      '<span class="mini cinza">por</span>' + x.trade.quero.itens.map(foto).join('') + x.tags.map(function (t) { return '<span class="mini">' + S.ad.todasTags[t] + '</span>'; }).join('') + '</button>' +
      (ab ? '<div><span class="mini cinza">Você dá</span>' + linhasAd(x.trade.dou.itens) + (x.trade.quero.itens.length ? '<span class="mini cinza">Você quer</span>' + linhasAd(x.trade.quero.itens) : '') +
        (x.trade.pct !== null ? '<div class="linha">' + dif(x.trade.pct) + '</div>' : '') + '</div>' +
        '<div class="dupla"><button type="button" data-a="moverAd" data-r="sobe"' + id + (k ? '' : ' disabled') + '>Subir</button><button type="button" data-a="moverAd" data-r="desce"' + id + (k < n - 1 ? '' : ' disabled') + '>Descer</button></div>' +
        (abertos['apagar' + x.id] ? '<div class="dupla"><button type="button" data-a="apagarAd"' + id + '>Apagar mesmo</button><button type="button" data-abre="apagar' + e(x.id) + '">Manter</button></div>'
          : '<div class="dupla"><button type="button" data-a="editarAd"' + id + '>Editar</button><button type="button" data-abre="apagar' + e(x.id) + '">Apagar</button></div>') : '') + '</div>';
  }
  function tFila() {
    var F = S.fila;
    var h = cab('Fila de anúncios', 'inicio');
    if (S.falta === 'tudo') return h + vazio('Abra o Trade Helper primeiro', 'O TT usa os itens que ele guarda. Depois volte e releia.') + RELER;
    if (!S.ad.conectado) return h + conectar();
    var novo = F.itens.length < F.max ? '<button type="button" data-a="novoAd">Montar outro anúncio</button>' : '<p class="cinza">A fila está cheia.</p>';
    if (!F.itens.length) return h + vazio('A fila está vazia', 'Monte o primeiro anúncio.') + '<button type="button" class="grande" data-a="novoAd">Montar anúncio</button>';
    return h + '<div class="resumo">' + topoFila() + '</div>' + chaveFila('parar') +
      '<button type="button" class="chave' + (F.avisar ? ' on' : '') + '" data-a="avisoFila" aria-pressed="' + F.avisar + '">' + (F.avisar ? '✓ ' : '') + 'Avisar quando liberar</button>' +
      F.itens.map(function (x, k) { return cartaoAd(x, k, F.itens.length); }).join('') + novo +
      '<p class="mini cinza">Sai 1 por vez, com 15 min ou mais entre eles: na hora com o TT aberto, ou quando o iPhone atualiza o widget ou o Atalhos roda.</p>';
  }
  function relogio() {
    var ms = S.ad.livreMs - Date.now();
    var s = Math.ceil(ms / 1000);
    var t = S.pausa ? ["Rolimon's em pausa até", S.pausa] : ms > 0 && S.ad.espera === 'tempo' ? ['', "O Rolimon's mandou esperar"]
      : ms > 0 ? [S.ad.espera === 'dia' || S.ad.espera === 'duvida' ? 'Nova tentativa em' : 'Próximo anúncio em',
        (s >= 3600 ? Math.floor(s / 3600) + ':' + ('0' + (Math.floor(s / 60) % 60)).slice(-2) : Math.floor(s / 60)) + ':' + ('0' + (s % 60)).slice(-2)]
        : ['', !S.fila.ligada || !S.fila.proximo ? 'Pode anunciar agora' : S.fila.andando ? 'Publicando…' : S.fila.pulou ? 'Tenta de novo em alguns minutos' : 'Sai em instantes'];
    [].forEach.call(document.querySelectorAll('.conta'), function (c) {
      if (c.firstChild.textContent !== t[0]) c.firstChild.textContent = t[0];
      if (c.lastChild.textContent !== t[1]) c.lastChild.textContent = t[1];
      c.classList.toggle('frase2', !/^\d/.test(t[1]));
    });
    // Zerou: pede o estado novo uma vez, para soltar os botões.
    if (S.ad.livreMs && ms <= 0 && zerou !== S.ad.livreMs && document.visibilityState === 'visible') {
      zerou = S.ad.livreMs;
      pedir('atualizar');
    }
  }
  function linhasAd(itens) {
    return itens.map(function (i) { return '<div class="it">' + foto(i) + '<div><span class="nm">' + e(i.nome) + '</span><small>' + preco(i) + '</small></div></div>'; }).join('');
  }
  function tAnunciar() {
    var a = S.ad;
    var T = a.trade;
    var h = cab(a.edita ? 'Editar anúncio' : 'Montar anúncio', 'fila');
    if (S.falta === 'tudo') return h + vazio('Abra o Trade Helper primeiro', 'O TT usa os itens que ele guarda. Depois volte e releia.') + RELER;
    if (!a.conectado) return h + conectar();
    h += '<div class="lados">' + ladoMontar('adDou', 'Você dá', T.dou) + ladoMontar('adQuero', 'Você quer', T.quero) + '</div>' +
      '<div><h3>Tags</h3><div class="tags">' + Object.keys(a.todasTags).map(function (t) {
        var on = a.tags.indexOf(t) >= 0;
        return '<button type="button" data-a="tag" data-k="' + t + '" aria-pressed="' + on + '"' + (on ? ' class="on"' : '') + '>' + a.todasTags[t] + '</button>';
      }).join('') + '</div><p class="mini cinza" style="margin-top:6px">Itens que você quer e tags dividem 4 vagas.</p></div>';
    var cancelar = a.edita ? '<button type="button" data-a="cancelarAd">Cancelar a edição</button>' : '';
    if (a.falta) return h + '<p class="cinza">' + e(a.falta) + '</p>' + cancelar;
    if (!abertos.previa) return h + '<button type="button" class="grande" data-abre="previa">Ver a prévia</button>' + cancelar;
    return h + '<div class="resumo"><h2>Assim vai para o Rolimon\'s</h2><span class="mini cinza">Você dá</span>' + linhasAd(T.dou.itens) +
      '<span class="mini cinza">Você quer</span>' + linhasAd(T.quero.itens) +
      (a.tags.length ? '<p>Tags: ' + a.tags.map(function (t) { return a.todasTags[t]; }).join(', ') + '</p>' : '') +
      (T.pct !== null ? '<div class="linha">' + dif(T.pct) + '</div>' : '') + '</div>' +
      '<button type="button" class="grande" data-a="salvarAd" data-k="' + e(a.chave) + '">' + (a.edita ? 'Salvar a mudança' : 'Pôr na fila') + '</button>' + cancelar +
      '<button type="button" data-a="publicar" data-k="' + e(a.chave) + '"' + (!a.livre && !a.andando ? '' : ' disabled') + '>' +
      (a.andando === 'publicar' ? 'Publicando…' : a.livre ? 'Próximo às ' + a.livre : 'Publicar agora') + '</button>' +
      (a.ultimo ? '<p class="mini ' + (a.ultimo.bom ? 'verde' : 'risco') + '">Último, ' + a.ultimo.hora + ': ' + e(a.ultimo.texto) + '.</p>' : '<p class="mini cinza">Todo mundo no Rolimon\'s vai ver este anúncio.</p>');
  }
  function tCacador() {
    var c = S.lab.caca;
    var u = c.hist[0];
    var hist = !!abertos.cacaHist;
    return '<div><h2>Caçar overpay sozinho</h2><p class="cinza" style="margin-top:6px">O widget lê os anúncios quando o iPhone o atualiza. O despertador do Atalhos lê a cada 2 min, por até 30 min.</p></div>' +
      '<button type="button" class="chave' + (c.ligado ? ' on' : '') + '" data-a="ligar" aria-pressed="' + c.ligado + '">' + (c.ligado ? '✓ Ligado' : 'Ligar') + '</button>' +
      (c.seguida ? '<p>Caçada de ' + c.seguida.hora + ': ' + e(c.seguida.texto) + '.</p>' : '') +
      (u ? '<div class="ult"><span class="mini cinza">Última, ' + u.hora + ', pelo ' + u.o + (u.net ? ', ' + u.net : '') + '</span><b>' + e(u.texto) + '</b>' +
        (u.melhor ? '<span class="mini verde">' + e(u.melhor) + '</span>' : '') + '</div>' : '<p class="mini cinza">Ainda não rodou. Toque em Rodar agora para ver como fica.</p>') +
      '<button type="button" class="grande" data-a="cacarAgora"' + (c.andando ? ' disabled' : '') + '>' + (c.andando ? 'Lendo os anúncios…' : 'Rodar agora') + '</button>' +
      '<p class="mini cinza">Avisos hoje: ' + c.hoje + ' de ' + c.max + '. Das 0h às 8h não avisa.</p>' +
      (c.hist.length > 1 ? '<button type="button" data-abre="cacaHist" aria-expanded="' + hist + '">' + (hist ? 'Fechar histórico' : 'Ver as últimas') + '</button>' +
        (hist ? '<ul class="lista solta">' + c.hist.slice(1).map(function (h) {
          return '<li><span>' + h.hora + ', ' + h.o + ': ' + e(h.texto) + '</span></li>';
        }).join('') + '</ul>' : '') : '');
  }
  // O que já foi provado e ele ainda usa: recolhido, no fim.
  function tFerramentas() {
    var ab = !!abertos.ferramentas;
    var bloco = function (classe, dentro) { return '<div class="t cor ' + classe + '">' + dentro + '</div>'; };
    return '<button type="button" class="chave" data-abre="ferramentas" aria-expanded="' + ab + '">' + (ab ? 'Fechar ferramentas' : 'Ferramentas') + '</button>' +
      (ab ? bloco('ad', tTradeAd()) + bloco('mass', tMass()) + bloco('lemb', tLembrete()) +
        '<button type="button" data-a="testes"' + (S.testes.andando ? ' disabled' : '') + '>' + (S.testes.andando ? 'Testando ' + e(S.testes.andando) : 'Rodar os testes de novo') + '</button>' : '');
  }
  function tMass() {
    var r = S.rodada;
    var meio = r && r.pos < r.total;
    return '<div><h2>Mass Send</h2><p style="margin-top:6px">' + (meio ? 'Você parou em ' + (r.pos + 1) + ' de ' + r.total + '.' : 'Uma trade, várias pessoas. O último toque é seu.') + '</p></div>' +
      (r ? '<div class="dupla"><button type="button" data-ir="rodar">' + (meio ? 'Continuar' : 'Ver resultado') + '</button><button type="button" data-ir="montar">Montar outra</button></div>'
        : '<button type="button" data-ir="montar">Montar trade</button>') +
      '<p class="mini">Enviadas em 24 h: ' + S.enviadas + ' de ' + S.maximo + (S.vaga ? '. Próxima vaga às ' + S.vaga : '') + '.</p>';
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
    por('resumo-fila', tResumoFila());
    por('fila', tFila());
    por('anunciar', tAnunciar());
    por('ferramentas', tFerramentas());
    por('cacador', tCacador());
    por('faca', tFaca());
    por('montar', tMontar());
    por('ensaio', tEnsaio());
    por('rodar', tRodar());
    if (tela === 'escolher') {
      por('esc-topo', tEscolherTopo());
      por('lista', tLista());
    }
    relogio();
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
    // Um pedido por vez; se a resposta não vier, libera (o ensaio usa a rede e demora mais).
    if (!acao || Date.now() < ocupado) return;
    ocupado = Date.now() + (acao === 'ensaiar' ? 40000 : 5000);
    abertos.porque = abertos.apagar = false;
    var espera = { ensaiar: ['Buscando…', 'montar'], conferir: ['…', 'rodar'] }[acao];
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

  setInterval(relogio, 1000);
  // O Atalhos pode publicar com a tela aberta.
  setInterval(function () {
    if ((S.ad.livre || S.fila.ligada) && document.visibilityState === 'visible' && Date.now() > ocupado) pedir('atualizar');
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
      bloco('faca', 'larga cor faz') + bloco('resumo-fila', 'larga cor ad') + bloco('cacador', 'larga escura caca') + bloco('ferramentas', 'larga escura') + '</main></div>', true) +
    camada('fila', '<div class="dentro coluna" id="fila"></div>') +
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
  const widget = ctx.origem === 'widget';
  if (!widget) Script.setShortcutOutput('Pulso ' + hora(Date.now()));
  try {
    await (widget ? rodarNoWidget() : rodarNoAtalhos());
  } catch (e) {
    anotarErro(ctx.origem, e);
  }
  if (widget) Script.setWidget(montarWidget());
}

module.exports = { executar };
