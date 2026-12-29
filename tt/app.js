// Trade Test (TT): o "Trade Helper teste". Carregado por tt/colar.js.
// Abre direto no app novo (tt/previa.html), com dados falsos. A parte real fica na tela "Fila de verdade" e no widget.
// Só lê os arquivos do Trade Helper; tudo que grava fica em Library/trade-test/.
// Não envia trade e não usa senha, cookie nem token do Roblox. Publica anúncio com o toque dele, ou sozinho
// só os da fila, que ele viu na prévia e ligou;
// a verificação do Rolimon's fica no Keychain e só vai para api.rolimons.com.

const PONTE = 'https://trade-test.invalid/';
const MIN = 60000;
const HORA = 60 * MIN;
const DIA = 24 * HORA;
const PULSO_MIN = 15;
const LADO_MAX = 4;
const LADOS = ['adDou', 'adQuero'];
const HOLD_ROBLOX_H = 6; // idade máxima do inventário do Roblox para valer o "em hold"
const ENTRE_PEDIDOS_MS = 3000; // o mesmo ritmo do Trade Helper com o Rolimon's
const PAUSAS_MIN = [5, 15, 30]; // bloqueio do Rolimon's: cresce a cada um seguido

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

// Lê, muda e grava sem esperar nada no meio: outra execução não entra entre os passos.
function mudar(nome, fn) {
  const d = objeto(ler(nome));
  const r = fn(d);
  gravar(nome, d);
  return r;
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
function horaCurta(ms) {
  const d = new Date(ms);
  return (d.toDateString() === new Date().toDateString() ? '' : doisDig(d.getDate()) + '/' + doisDig(d.getMonth() + 1) + ' ') + hora(ms);
}
const fmtNum = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
const esperar = (ms) => new Promise((ok) => { Timer.schedule(ms, false, () => ok(null)); });
const noMaximo = (p, ms) => Promise.race([p, esperar(ms)]);

// ---------- Estado da tela ----------
// O resto do arquivo passa intacto: "votos" ainda entra no contador das 24 h e "nunca" vale no caçador.
function lerEstado() {
  const d = objeto(ler('estado'));
  return Object.assign({}, d, {
    cacar: d.cacar === true, // caçar overpay em cada atualização do widget
    // O anúncio que está sendo montado: até 4 itens dele; pedidos e tags dividem as 4 vagas do outro lado.
    adDou: lista(d.adDou).map(String).slice(0, LADO_MAX),
    adQuero: lista(d.adQuero).map(String).slice(0, LADO_MAX),
    adTags: lista(d.adTags).filter((t) => TAGS[t]).slice(0, LADO_MAX),
    adEdit: d.adEdit ? String(d.adEdit) : null, // o anúncio da fila que está aberto para editar
    adGuardado: d.adGuardado || null, // o que estava montado antes de editar: { dou, quero, tags }
  });
}
const salvar = (est) => gravar('estado', est);

// ---------- Avisos ----------
const enderecoTT = (fim) => 'scriptable:///run/' + encodeURIComponent(Script.name()) + (fim || '');

function novoAviso(id, titulo, corpo, abre) {
  const n = new Notification();
  n.identifier = id;
  n.threadIdentifier = 'trade-test';
  n.title = titulo;
  n.body = corpo;
  n.openURL = abre;
  return n;
}

// O lembrete de trade ad e o aviso de anúncio liberado saíram do TT: cancela os que ficaram marcados.
async function tirarAvisosAntigos() {
  const ids = lista(await noMaximo(Notification.allPending(), 3000)).map((n) => String((n && n.identifier) || ''))
    .filter((id) => id.indexOf('tt-lembrete-') === 0 || id === 'tt-fila-livre');
  if (ids.length) await noMaximo(Notification.removePending(ids), 3000);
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
      texto = await noMaximo(r.loadString(), (segundos + 5) * 1000);
    } catch (e) {
      texto = null;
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

// Segundos, ms ou texto de data -> ms (0 = sem data).
function msDe(v) {
  const n = Number(v);
  if (n > 0) return n > 1e11 ? n : n * 1000;
  const t = typeof v === 'string' ? Date.parse(v) : NaN;
  return t > 0 ? t : 0;
}

// O inventário público dele, conferido antes de publicar: { t, livres: { id: [uaid] } } ou { t, erro }.
const INV = {};
async function conferirPessoa(u, aindaVale, segundos) {
  try {
    const texto = await pedirRede('https://api.rolimons.com/players/v1/playerassets/' + u, segundos, aindaVale);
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
    const r = { t: Date.now(), livres: {} };
    for (const id of Object.keys(assets)) r.livres[id] = lista(assets[id]).map(String).filter((x) => !holds[x]);
    INV[u] = r;
  } catch (e) {
    INV[u] = { t: Date.now(), erro: (e && e.message) || String(e) };
  }
}

// ---------- Dados do Trade Helper (somente leitura) ----------
let TH = { falta: 'tudo', salvoEm: 0, eu: 0, meus: {}, uaids: {}, catalogo: {}, alvos: [], fotos: {} };

// leve: sem fotos; no widget a memória é curta.
function lerTradeHelper(leve) {
  const r = { falta: 'tudo', salvoEm: 0, eu: 0, meus: {}, uaids: {}, catalogo: {}, alvos: [], fotos: {} };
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
  r.falta = null;
  return r;
}

function relerTradeHelper(est) {
  try {
    TH = lerTradeHelper();
  } catch (e) {
    anotarErro('ler Trade Helper', e);
  }
  if (TH.falta) return;
  // Item escolhido que saiu do inventário ou entrou em hold: sai do lado "Você dá".
  const usados = {};
  est.adDou = est.adDou.filter((id) => {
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

// Os itens livres dele, um por cópia.
function meusLivres() {
  const l = [];
  for (const id of Object.keys(TH.meus)) for (let k = 0; k < TH.meus[id]; k++) l.push(id);
  return l;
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
  const s = Math.abs(pct).toFixed(1).replace('.', ',') + '%';
  return pct > 0.049 ? '+' + s : pct < -0.049 ? '-' + s : '0%';
}

// ---------- Uma execução por vez, entre widget e tela ----------
const TRAVA_WIDGET_MS = 20000;
const TRAVA_MS = 2 * MIN; // maior que o pedido mais lento; se a execução morrer, vence sozinha
const travada = () => {
  const resta = Number(objeto(ler('trava')).ate) - Date.now();
  return resta > 0 && resta <= TRAVA_MS;
};
// o = 'w' (widget) ou 'f' (TT aberto). null = outra está rodando.
function pegarTrava(o) {
  if (travada()) return null;
  const id = Date.now() + '-' + Math.random();
  const segurar = () => gravar('trava', { id, o, ate: Date.now() + (o === 'w' ? TRAVA_WIDGET_MS : TRAVA_MS) });
  segurar();
  // Venceu enquanto o iOS segurava a execução: não é mais minha, mesmo que ninguém tenha pegado.
  const minha = () => travada() && objeto(ler('trava')).id === id;
  return {
    o,
    minha,
    renovar: () => {
      if (!minha()) return false;
      segurar();
      return true;
    },
    soltar: () => { if (objeto(ler('trava')).id === id) gravar('trava', {}); },
  };
}

// ---------- Caçador de overpay (só no widget) ----------
// Arquivo próprio: o widget nunca grava o estado, que é da tela.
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
const CACA_HIST = 30;

// Linha da API -> { id, ms, u, da, robux, pede, tags } ou null se vier em outro formato.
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
  return { id: String(a[0]), ms: msDe(a[1]), u: Number(a[2]) || 0, da, robux: Math.max(Math.floor(Number(of.robux) || 0), 0), pede, tags: lista(pd.tags) };
}

// Os anúncios que pagam a mais e pedem só itens livres dele. Primeiro os que pedem 1 item, depois o maior ganho (%).
function acharOverpay(ads, nunca) {
  const livres = meusLivres();
  const nomes = (l) => l.map((i) => i.nome).join(' + ');
  const bons = [];
  for (const ad of ads) {
    // Uma tag junto do item pede algo a mais: a conta exata não vale.
    if (!ad.u || ad.u === TH.eu || nunca[ad.u] || !ad.da.length || !ad.pede.length || ad.tags.length) continue;
    if (quantosTem(livres, ad.pede) < ad.pede.length) continue;
    const dou = ad.pede.map(descreverItem);
    const rec = ad.da.map(descreverItem);
    if (dou.concat(rec).some((i) => !(valorDe(i) > 0)) || rec.some((i) => i.projected)) continue;
    const d = dou.reduce((s, i) => s + valorDe(i), 0);
    const v = rec.reduce((s, i) => s + valorDe(i), 0) + ad.robux * 0.7; // o Roblox fica com 30% dos Robux
    const pct = ((v - d) / d) * 100;
    if (pct < CACA_PCT || v - d < CACA_VALUE || v > d * CACA_FREIO) continue;
    bons.push({
      u: ad.u, ms: ad.ms, id: ad.id, pct, um: dou.length === 1,
      chave: ad.u + '|' + ad.da.slice().sort().join() + '|' + ad.robux + '|' + ad.pede.slice().sort().join(),
      ganho: '+' + fmtNum(v - d) + ' (' + textoPct(pct) + ')',
      quer: (dou.length === 1 ? 'Quer só o seu ' : 'Quer só os seus ') + nomes(dou),
      recebe: 'Você recebe ' + nomes(rec) + (ad.robux ? ' + ' + fmtNum(ad.robux) + ' Robux' : ''),
    });
  }
  return bons.sort((a, b) => b.um - a.um || b.pct - a.pct);
}

// Uma caçada: 1 pedido, no máximo 1 aviso. vale() = false: a trava não é mais desta execução, então não pede nem avisa.
async function cacar(nunca, vale) {
  const t = Date.now();
  // A linha entra antes da rede: se o iOS matar no meio, a etapa mostra onde parou.
  const vez = mudar('cacador', (d) => {
    d.hist = lista(d.hist);
    const u = d.hist[d.hist.length - 1];
    if (u && Math.abs(t - u.t) < CACA_ENTRE_MS) return false;
    d.hist = d.hist.concat([{ t, etapa: 'esperando a rede' }]).slice(-CACA_HIST);
    return true;
  });
  if (!vez) return;
  const noHist = (d, x) => Object.assign(lista(d.hist).find((h) => h.t === t) || {}, x);
  const anotar = (x) => mudar('cacador', (d) => { noHist(d, x); });
  try {
    const texto = await pedirRede(URL_LISTA, 4, vale); // com a folga, 9 s no total
    if (texto === null || !vale()) throw new Error('passou do tempo ou o iOS congelou');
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
    TH = lerTradeHelper(true);
    if (TH.falta) throw new Error('sem os seus itens: abra o Trade Helper uma vez');
    const bons = acharOverpay(ads, nunca);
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
      const c = bons.find((x) => !d.avisados[x.chave] && (!x.ms || agora - x.ms < CACA_IDADE_MS));
      const segura = !c ? (bons.length ? 'já avisado' : '') : h >= SILENCIO[0] && h < SILENCIO[1] ? 'silêncio'
        : agora - TH.salvoEm > CACA_DADOS_MS ? 'dados velhos, abra o Trade Helper' : d.dia.n >= CACA_AVISOS_DIA ? 'limite do dia' : '';
      const vai = c && !segura ? c : null;
      if (vai) {
        d.avisados[vai.chave] = agora;
        d.dia.n++;
      }
      const melhor = vai || bons[0];
      if (melhor) d.achado = { t: agora, ganho: melhor.ganho }; // para o widget
      noHist(d, { novos, achados: bons.length, segura, avisos: vai ? 1 : 0, etapa: vai ? 'mandando o aviso' : '' });
      return vai;
    });
    if (manda) {
      const n = novoAviso('tt-caca-' + manda.id, manda.quer, manda.recebe + '. Ganho: ' + manda.ganho, 'https://www.roblox.com/users/' + manda.u + '/trade');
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
  } catch (e) {
    anotar({ erro: ((e && e.message) || String(e)).slice(0, 200), etapa: '' });
  }
}

function linhaCaca(h) {
  if (h.etapa) return Date.now() - h.t < MIN ? 'rodando' : 'o iOS parou no meio (' + h.etapa + ')';
  if (h.erro) return h.erro;
  return h.ads + ' anúncios, ' + h.novos + ' novos, ' + h.achados + (h.achados === 1 ? ' achado' : ' achados') +
    (h.avisos ? ', avisou' : h.segura ? ', sem aviso: ' + h.segura : '');
}

// ---------- Widget ----------
const WIDGET_CEDO_MS = 8000; // acordou até isto antes de liberar: espera e publica
const WIDGET_MAX_MS = 10000;
const WIDGET_SOBRA_MS = 8000; // publicar levou mais que isto: não sobra tempo para caçar na mesma atualização
let widgetTravado = false; // nesta atualização, o widget pulou porque outra execução segurava a trava

// Por atualização: no máximo um anúncio e uma leitura, com tempo curto. O desenho vem depois, em qualquer caso.
async function rodarNoWidget() {
  if (pausaAte()) return;
  const trava = pegarTrava('w');
  if (!trava) {
    widgetTravado = true;
    return;
  }
  let noTempo = true;
  try {
    await esperarLiberar(trava, WIDGET_CEDO_MS);
    trava.renovar();
    const ini = Date.now();
    await publicarFila(trava).catch((e) => anotarErro('fila no widget', e));
    const est = objeto(ler('estado'));
    if (est.cacar !== true || Date.now() - ini > WIDGET_SOBRA_MS || !trava.renovar()) return;
    await noMaximo(cacar(objeto(est.nunca), () => noTempo && trava.minha()), WIDGET_MAX_MS);
  } finally {
    noTempo = false;
    trava.soltar();
  }
}

// Por que a fila de verdade parou sem ele mandar. '' = não parou.
function filaParou(f) {
  const m = f.ligada ? '' : String(objeto(f.desligou).m || '');
  if (m) return /^(você desligou|o acesso foi apagado)/.test(m) ? '' : m;
  return f.ligada && f.itens.length && !escolherAd(f.itens).item ? 'nenhum anúncio ligado' : '';
}

// Provisório: o desenho novo, com dados falsos, vem do redesign. A fila parada é sempre de verdade.
function montarWidget() {
  const agora = Date.now();
  const c = objeto(ler('cacador'));
  const u = lista(c.hist).filter((h) => h.ads != null).slice(-1)[0];
  const ligado = objeto(ler('estado')).cacar === true;
  const w = new ListWidget();
  const f = lerFila();
  const parou = filaParou(f);
  const prox = f.ligada ? escolherAd(f.itens).item : null;
  // Com a fila ligada, pede a atualização para logo depois de o próximo anúncio liberar, nunca antes. O iOS pode atrasar.
  const livre = prox ? adLivreEm() : 0;
  // Pulou só porque outra execução segurava a trava: volta em 5 min, não em 15.
  const logo = prox && !livre && widgetTravado;
  w.refreshAfterDate = new Date(logo ? agora + 5 * MIN : livre && livre - agora < 20 * MIN ? livre + 5000 : agora + PULSO_MIN * MIN);
  w.url = enderecoTT(parou ? '?fila=1' : '');
  if (config.runsInAccessoryWidget) {
    w.addText('Teste: ' + (parou ? 'a fila parou' : prox ? 'anúncio ' + (livre ? hora(livre) : 'na próxima atualização') : !ligado ? 'tudo desligado' : u ? 'caçada ' + hora(u.t) : 'sem caçada'));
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
  if (parou) {
    texto('Teste', Font.semiboldRoundedSystemFont(13), '#9a9aa1');
    texto('A fila parou', Font.blackRoundedSystemFont(24), '#ff9f5a');
    texto(parou, Font.semiboldRoundedSystemFont(13), '#f5f5f7', 4);
    w.addSpacer();
    return w;
  }
  if (prox) {
    texto('Teste: próximo anúncio', Font.semiboldRoundedSystemFont(13), '#9a9aa1');
    if (livre) texto(hora(livre), Font.blackRoundedSystemFont(36), '#7ee0ae');
    else texto('Sai na próxima atualização', Font.blackRoundedSystemFont(17), '#7ee0ae', 2);
    texto(prox.nome, Font.semiboldRoundedSystemFont(13), '#f5f5f7');
    w.addSpacer();
    texto(!ligado ? 'Caçador desligado' : u ? 'Caçada ' + hora(u.t) + ', ' + u.ads : 'Nenhuma caçada', Font.semiboldRoundedSystemFont(12), '#9a9aa1');
    texto(c.achado ? c.achado.ganho : 'Nenhum achado', Font.boldRoundedSystemFont(13), '#b8a6ff');
    return w;
  }
  texto('Teste: ' + (ligado ? 'última caçada' : 'caçador desligado'), Font.semiboldRoundedSystemFont(13), '#9a9aa1');
  texto(u ? hora(u.t) : '--:--', Font.blackRoundedSystemFont(40), '#7ee0ae');
  texto(u ? u.ads + ' anúncios' : 'Nenhuma ainda', Font.semiboldRoundedSystemFont(13), '#f5f5f7');
  w.addSpacer();
  const a = c.achado;
  texto(a ? a.ganho : 'Nenhum achado', Font.boldRoundedSystemFont(13), '#b8a6ff');
  if (a) texto('achado ' + horaCurta(a.t), Font.semiboldRoundedSystemFont(12), '#9a9aa1');
  return w;
}

// ---------- Trade ad pelo TT ----------
// A verificação do Rolimon's vive só no Keychain: daqui ela sai apenas no pedido a URL_API.
const URL_API = 'https://api.rolimons.com/';
const COFRE = typeof Keychain === 'undefined' ? null : Keychain; // o loader não passa o Keychain explicitamente
const COFRE_CHAVE = 'trade-test-rolimons';
const AD_ENTRE_MS = 15 * MIN;
const AD_FALHAS = 2; // recusas seguidas que param a fila
const AD_FILA_MAX = 20;
const AD_DIA = 60; // limite do Rolimon's (página tradeadcreate, 29/12); aqui, em 24 h corridas
const AD_TENTA_MS = HORA; // recusa pelo limite do dia, ou sem dizer qual foi
const ANDANDO = {}; // o que roda por fora da fila da tela: { publicar, filaAgora, ... }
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
function lerAcesso() {
  const a = lerCofre();
  return a && TH.eu && a.u === TH.eu ? a.v : null;
}
function apagarAcesso() {
  pararFila('o acesso foi apagado');
  if (COFRE && COFRE.contains(COFRE_CHAVE)) COFRE.remove(COFRE_CHAVE);
}

// Todo texto que vai para arquivo ou tela passa aqui: tira a verificação e qualquer código comprido.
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
      texto = await noMaximo(r.loadString(), (o.segundos + 5) * 1000);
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
  if (TH.falta) return 'Abra o Trade Helper primeiro';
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
// o = quem publicou: 'w' (widget), 'f' (TT aberto) ou 'm' (Publicar agora).
async function enviarAnuncio(est, acesso, conferir, segundos, o) {
  const x = await mandarAnuncio(est, acesso, conferir, segundos, o);
  if (x.r === 'nao' ? x.espera === 'dia' : em24h(objeto(ler('tradead'))).length >= AD_DIA) await avisarLimite();
  return x;
}
// Bateu o limite: a fila segue ligada e publica quando abre vaga. No máximo 1 aviso em 24 h.
async function avisarLimite() {
  const vai = mudar('fila', (d) => {
    if (!d.ligada || Date.now() - (Number(d.limiteEm) || 0) < DIA) return false;
    d.limiteEm = Date.now();
    return true;
  });
  if (vai) {
    await avisarFila('tt-fila-limite', 'Limite de ' + AD_DIA + ' anúncios', 'Você bateu o limite de 24 h. A fila continua sozinha quando abrir vaga.')
      .catch((e) => anotarErro('aviso do limite', e));
  }
}
async function mandarAnuncio(est, acesso, conferir, segundos, o) {
  const corpo = JSON.stringify({ player_id: TH.eu, offer_item_ids: est.adDou.map(Number), request_item_ids: est.adQuero.map(Number), request_tags: est.adTags });
  let saiu = false;
  let t = 0;
  const anotar = (x) => {
    mudar('tradead', (d) => {
      const outras = lerSaidas(d).filter((s) => Math.abs(s.t - t) >= 5000 && t - s.t < 2 * DIA);
      d.saidas = x.r === 'nao' ? outras : outras.concat([{ t, r: x.r, o }]);
      if (x.r === 'sim') for (const k of lista(d.recusas)) if (!k.voltou) Object.assign(k, { voltou: t, nVolta: em24h(d).length - 1 });
      d.post = Object.assign({}, d.post, x);
    });
    return x;
  };
  let r;
  try {
    r = await pedirRoli('tradeads/v1/createad', {
      post: true, segundos, acesso, corpo,
      antes: () => {
        // De novo aqui: a tela e o widget podem querer publicar juntos.
        if (adLivreEm()) throw new Error('próximo anúncio às ' + hora(adLivreEm()));
        conferir();
        t = Date.now();
        anotar({ t, r: 'enviando', status: null, msg: '', espera: '', nome: nomeAd(est.adDou, est.adQuero, est.adTags), livre: t + AD_ENTRE_MS });
        saiu = true;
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
// fila.json: { ligada, seq, itens: [{ id, nome, dou, quero, tags, ligado, feito, motivo }], seguidas, limiteEm,
//   hist: [{ t, id, nome, o, r, status, msg }], desligou: { t, m }, pulou: { t, m } }.
// A ordem dos itens é a do rodízio; "feito" é a posição na volta. Sempre por mudar(): a tela e o widget mexem.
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

// Volta ao que estava montado antes de editar.
function fecharEdicao(est) {
  const g = objeto(est.adGuardado);
  est.adDou = lista(g.dou);
  est.adQuero = lista(g.quero);
  est.adTags = lista(g.tags);
  est.adEdit = est.adGuardado = null;
}

// Falta pouco para liberar: confere o inventário já e espera até o segundo certo. Quem publica é publicarFila.
async function esperarLiberar(trava, maximo) {
  const f = lerFila();
  const livre = adLivreEm();
  if (!livre || livre - Date.now() > maximo || !f.ligada || !escolherAd(f.itens).item) return;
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
// O toque abre a fila de verdade, não a prévia.
const avisarFila = async (id, titulo, corpo) => novoAviso(id, titulo, limparTexto(corpo).slice(0, 200), enderecoTT('?fila=1')).schedule();
async function pararEAvisar(motivo) {
  pararFila(motivo);
  await avisarFila('tt-fila', 'Fila de anúncios parada', motivo);
}

// livres: ids das cópias livres no inventário público, conferido agora.
function porQueNao(i, livres) {
  if (quantosTem(livres, i.dou) < i.dou.length || quantosTem(meusLivres(), i.dou) < i.dou.length) return 'um item saiu do inventário, está em hold ou foi desmarcado';
  return verAnuncio(comoEst(i)).falta;
}

let filaEspera = 0; // nesta execução: não insiste antes desta hora depois de uma falha
// Sem toque: no máximo 1 por chamada, sempre com a trava. true = tentou enviar. No widget, tempos curtos.
async function publicarFila(trava) {
  const rapido = trava.o === 'w';
  const d0 = lerFila();
  if (!d0.ligada || !escolherAd(d0.itens).item || adLivreEm() || pausaAte() || Date.now() < filaEspera) return false;
  const pular = (m, ms) => {
    filaEspera = Date.now() + ms;
    mudar('fila', (d) => { d.pulou = { t: Date.now(), m: limparTexto(m).slice(0, 160) }; });
    return false;
  };
  TH = lerTradeHelper(rapido); // com a tela aberta, ela ainda usa as fotos
  // Inventário vazio pode ser dado quebrado: não desliga a fila inteira por isso.
  if (TH.falta || !Object.keys(TH.meus).length) return pular('sem os dados do Trade Helper', 10 * MIN);
  const acesso = lerAcesso();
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
        d.hist = lista(d.hist).concat([{ t, id: item.id, nome: item.nome, o: trava.o, r: 'enviando' }]).slice(-40);
      });
    }, rapido ? 10 : 45, trava.o);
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
  if (x.primeira && x.espera !== 'dia') await avisarFila('tt-fila-espera', 'Fila de anúncios esperando', "O Rolimon's mandou esperar. O TT tenta de novo de hora em hora.");
  if (x.r !== 'nao' || x.espera) return true;
  if (x.venceu) await pararEAvisar("O acesso do Rolimon's venceu. Pegue uma frase nova.");
  else if (x.parou) await pararEAvisar("O Rolimon's segurou: " + x.msg);
  else if (seguidas >= AD_FALHAS) await pararEAvisar(AD_FALHAS + ' falhas seguidas: ' + x.msg);
  return true;
}

function linhaPost(p) {
  const extra = (p.status ? ' (HTTP ' + p.status + ')' : '') + (p.msg ? ': ' + p.msg : '');
  if (p.r === 'enviando') return ANDANDO.publicar || Date.now() - p.t < MIN ? 'publicando' : 'parou no meio, talvez publicado';
  return { sim: 'publicado', nao: 'não publicado', talvez: 'talvez publicado' }[p.r] + extra;
}

// ---------- App novo, com dados falsos ----------
// tt/previa.html, do mesmo commit do app.js. previa.html guarda a última cópia boa; previa.json, { sha, em }.
// previa-estado.json: o estado falso que a página salva. Nada daqui lê esse arquivo além da própria página.
const PREVIA_URL = 'https://raw.githubusercontent.com/rafaexxxx/trade-helper/';
const PREVIA_ESTADO_MAX = 200000; // caracteres
const previaBoa = (t) => /<head(\s[^>]*)?>/i.test(t) && /<\/html>\s*$/i.test(t);
const SHA = /^[0-9a-f]{40}$/;
// "9.0 teste N": o número vem da própria página e sobe a cada publicação.
function versaoDe(t, sha) {
  const m = /<meta\s+name="tt-versao"\s+content="([^"<>]{1,30})"/i.exec(t);
  return m ? m[1] : String(sha).slice(0, 7);
}

// { html, versao }. Sem internet ou com a nova quebrada, vale a cópia; sem cópia, dá erro.
async function obterPrevia(ctx) {
  const arq = fm.joinPath(DIR, 'previa.html');
  const copia = fm.fileExists(arq) ? fm.readString(arq) : '';
  const salvo = objeto(ler('previa')).sha;
  const salva = previaBoa(copia) ? { html: copia, versao: versaoDe(copia, salvo) } : null;
  const velha = () => ({ html: salva.html, versao: salva.versao + ', cópia' });
  if (salva && SHA.test(ctx.sha) && salvo === ctx.sha) return ctx.aviso ? velha() : salva;
  try {
    const sha = SHA.test(ctx.sha) ? ctx.sha : 'trade-test';
    const segundos = salva ? 6 : 20;
    const r = new Request(PREVIA_URL + sha + '/tt/previa.html');
    r.timeoutInterval = segundos;
    const nova = await noMaximo(r.loadString(), (segundos + 5) * 1000);
    if (nova === null || nova === undefined) throw new Error(SEM_INTERNET);
    const status = r.response ? r.response.statusCode : 0;
    if (status !== 200) throw new Error('o GitHub respondeu HTTP ' + status);
    if (!previaBoa(nova)) throw new Error('a página veio incompleta');
    const tmp = fm.joinPath(DIR, 'previa-nova.html');
    fm.writeString(tmp, nova);
    // A versão sai antes e volta por último: parou no meio, a próxima vez baixa de novo.
    gravar('previa', {});
    if (fm.fileExists(arq)) fm.remove(arq);
    fm.move(tmp, arq);
    gravar('previa', { sha, em: Date.now() });
    return { html: nova, versao: versaoDe(nova, sha) };
  } catch (e) {
    if (!salva) throw e;
    anotarErro('app novo', e);
    return velha();
  }
}

// Roda DENTRO da página nova (injetada por toString), antes dos scripts dela.
function molduraPrevia(PONTE, FOTOS, ESTADO, MAX, VERSAO) {
  var seq = 0;
  // Só dois pedidos existem: 'fila' (abrir a fila de verdade) e 'salvar' (o TT vem buscar o texto).
  function pedir(acao) {
    var f = document.createElement('iframe');
    f.style.display = 'none';
    f.src = PONTE + acao + '?t=' + Date.now() + '-' + (++seq);
    document.documentElement.appendChild(f);
    setTimeout(function () { if (f.parentNode) f.parentNode.removeChild(f); }, 3000);
  }
  window.PREVIA_FOTOS = FOTOS;
  window.PREVIA_ESTADO = ESTADO;
  window.salvarPrevia = function (estado) {
    var s;
    try {
      s = JSON.stringify(estado === undefined ? null : estado);
    } catch (e) {
      return false;
    }
    if (typeof s !== 'string' || s.length > MAX) return false;
    window.__estadoTT = s;
    pedir('salvar');
    return true;
  };
  window.abrirFilaDeVerdade = function () { pedir('fila'); };
  document.addEventListener('DOMContentLoaded', function () {
    var c = document.createElement('div');
    c.style.cssText = 'all:initial!important;position:fixed!important;right:0!important;top:45%!important;z-index:2147483647!important';
    var r = c.attachShadow({ mode: 'closed' });
    r.innerHTML = '<style>button{display:block;margin:0;padding:0 0 0 14px;border:0;background:transparent;-webkit-tap-highlight-color:transparent}' +
      'span{display:block;box-sizing:border-box;min-width:30px;padding:10px 5px;border:1px solid #4a4a52;border-right:0;border-radius:10px 0 0 10px;background:rgba(14,14,16,.85);color:#c8c8d0;' +
      'font:600 12px/1.3 -apple-system,system-ui,sans-serif;writing-mode:vertical-rl;-webkit-writing-mode:vertical-rl;text-align:center}' +
      'small{display:block;color:#a0a0a8;font-size:10px;font-weight:500}</style><button type="button" aria-label="Abrir a fila de verdade"><span>Fila de verdade<small></small></span></button>';
    r.querySelector('small').textContent = VERSAO;
    r.querySelector('button').addEventListener('click', window.abrirFilaDeVerdade);
    document.documentElement.appendChild(c); // fora do body: a página pode redesenhar o body inteiro
  });
}

// Só entram o estado falso e o nome e endereço das fotos: nada de conta, inventário ou acesso. A política fecha a rede, menos essas fotos.
function montarPrevia(p) {
  const fotos = {};
  const sites = {};
  for (const id of Object.keys(TH.fotos)) {
    if (!TH.catalogo[id]) continue;
    const i = descreverItem(id);
    const site = /^https:\/\/[a-z0-9.-]+(?=\/)/i.exec(i.foto || '');
    if (!site) continue;
    fotos[i.nome] = i.foto;
    sites[site[0]] = 1;
  }
  const politica = "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; font-src data:; frame-src " + PONTE + '; img-src data: blob: ' + Object.keys(sites).join(' ');
  const topo = '<meta http-equiv="Content-Security-Policy" content="' + politica + '">' +
    '<script>(' + molduraPrevia.toString() + ')(' + [PONTE, fotos, ler('previa-estado'), PREVIA_ESTADO_MAX, p.versao].map(serializar).join(',') + ');</script>';
  return p.html.replace(/<head(\s[^>]*)?>/i, (m) => m + topo);
}

// ---------- Tela "Fila de verdade" ----------
const serializar = (x) => JSON.stringify(x === undefined ? null : x)
  .replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');

function estadoFila() {
  const d = lerFila();
  const prox = escolherAd(d.itens).item;
  const p = objeto(objeto(ler('tradead')).post);
  const pulou = objeto(d.pulou);
  return {
    ligada: d.ligada === true, andando: !!ANDANDO.filaAgora, max: AD_FILA_MAX,
    itens: d.itens.map((i) => ({
      id: i.id, nome: i.nome, ligado: !!i.ligado, feito: !!i.feito, prox: !!prox && prox.id === i.id, motivo: i.motivo || '',
      semItem: !TH.falta && quantosTem(meusLivres(), i.dou) < i.dou.length,
      trade: compararLados(i.dou, i.quero), tags: i.tags,
    })),
    proximo: prox ? prox.nome : null,
    ultimo: p.t ? (p.nome ? p.nome + ', ' : '') + horaCurta(p.t) + ', ' + linhaPost(p) : null,
    pulou: d.ligada && pulou.t > (p.t || 0) ? horaCurta(pulou.t) + ', ' + pulou.m : null,
    desligou: !d.ligada && d.desligou ? d.desligou.m.replace(/\.$/, '') : null,
  };
}

function estadoAd(est) {
  const d = objeto(ler('tradead'));
  const a = verAnuncio(est);
  const v = objeto(d.verificar);
  const g = objeto(d.pegar);
  const conectado = !!lerAcesso();
  const falha = conectado ? null : v.t && !v.ok && v.t >= (g.t || 0) ? v : g.t && !g.ok ? g : null;
  const espera = verEspera();
  return {
    cofre: !!COFRE, eu: !!TH.eu, conectado,
    frase: !conectado && d.fraseU === TH.eu ? d.frase || null : null,
    falha: falha ? falha.msg : null,
    andando: ANDANDO.pegarFrase ? 'frase' : ANDANDO.verificar ? 'verificar' : ANDANDO.publicar ? 'publicar' : null,
    edita: est.adEdit, livreMs: espera.ate, espera: espera.tipo, em24: em24h(d).length, maxDia: AD_DIA,
    trade: a.trade, tags: est.adTags, todasTags: TAGS, falta: a.falta, chave: a.chave,
    livre: espera.ate ? hora(espera.ate) : null,
    ultimo: d.post ? { hora: horaCurta(d.post.t), texto: linhaPost(d.post), bom: d.post.r === 'sim' } : null,
  };
}

function montarEstado(est, versao, aviso, ir) {
  const u = lista(objeto(ler('cacador')).hist).slice(-1)[0];
  return {
    versao,
    caca: { ligado: est.cacar, ultima: u ? horaCurta(u.t) + ', ' + linhaCaca(u) : null },
    ad: estadoAd(est),
    fila: estadoFila(),
    aviso: aviso || null,
    ir: ir || null,
    pausa: pausaAte() ? hora(pausaAte()) : null,
    ladoMax: LADO_MAX,
    falta: TH.falta,
    inv: Object.keys(TH.meus).map((id) => Object.assign(descreverItem(id), { livres: TH.meus[id] })).sort((a, b) => valorDe(b) - valorDe(a)),
    alvos: TH.alvos.map(descreverItem),
  };
}

function lerPedido(url, ponte) {
  const partes = url.slice(ponte.length).split('?');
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

// Faz o que a tela da fila pediu. Devolve { aviso, ir (tela) }.
function atender(p, est) {
  switch (p.acao) {
    // Acesso (pegar a frase e conferir usam a rede: rodam por fora da fila de pedidos)
    case 'copiarFrase': {
      const f = objeto(ler('tradead')).frase;
      if (!f) return {};
      Pasteboard.copyString(f);
      return { aviso: 'Copiada. Cole na sua bio do Roblox.' };
    }
    case 'apagarAcesso':
      apagarAcesso();
      return { aviso: 'Acesso apagado' };

    // Fila: só entra o que está na prévia do anúncio; a chave prova que é o mesmo.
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
      const falta = i.ligado ? '' : quantosTem(meusLivres(), i.dou) < i.dou.length ? 'Tem item que não está livre' : verAnuncio(comoEst(i)).falta;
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
      mudar('fila', (d) => { Object.assign(d, { ligada: true, seguidas: 0, desligou: null, pulou: null }); });
      filaEspera = 0;
      return { aviso: 'Fila ligada' };
    case 'pararFila':
      pararFila('você desligou');
      return { aviso: 'Fila desligada' };

    case 'cacador':
      est.cacar = !est.cacar;
      salvar(est);
      return { aviso: est.cacar ? 'Caçador ligado' : 'Caçador desligado' };

    // Montar o anúncio
    case 'tag': {
      if (!TAGS[p.k]) return {};
      const k = est.adTags.indexOf(p.k);
      if (k >= 0) est.adTags.splice(k, 1);
      else if (est.adQuero.length + est.adTags.length >= LADO_MAX) return { aviso: 'São até ' + LADO_MAX + ' entre itens e tags' };
      else est.adTags.push(p.k);
      salvar(est);
      return {};
    }
    case 'por': {
      if (LADOS.indexOf(p.lado) < 0 || (!TH.catalogo[p.id] && !TH.meus[p.id])) return {};
      const cheio = est[p.lado].length + (p.lado === 'adQuero' ? est.adTags.length : 0) >= LADO_MAX;
      if (cheio) return { aviso: p.lado === 'adQuero' ? 'São até ' + LADO_MAX + ' entre itens e tags' : 'Já tem ' + LADO_MAX + ' itens' };
      if (p.lado === 'adDou' && est.adDou.filter((id) => id === p.id).length >= (TH.meus[p.id] || 0)) return { aviso: 'Sem outra cópia livre' };
      est[p.lado].push(p.id);
      salvar(est);
      return {};
    }
    case 'tirar': {
      const k = LADOS.indexOf(p.lado) < 0 ? -1 : est[p.lado].indexOf(p.id);
      if (k < 0) return {};
      est[p.lado].splice(k, 1);
      salvar(est);
      return {};
    }
    case 'reler':
      relerTradeHelper(est);
      return { aviso: 'Dados relidos' };
    default: // 'atualizar': só devolve o estado novo
      return {};
  }
}

async function abrirTela(ctx) {
  const est = lerEstado();
  relerTradeHelper(est);
  const wv = new WebView();
  // Só a tela da fila conhece este endereço: a página nova não consegue pedir nada dela.
  const ponteFila = PONTE + Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2) + '/';
  let fechada = false;
  let mostrada = false;
  let naPrevia = false; // o app novo está na tela: dele só valem 'fila' e 'salvar'
  let previa = null;
  let salvando = false;
  let ultimo = '';
  let errosPagina = 0;
  // Um pedido por vez, na ordem. Começa cancelando os avisos antigos, sem segurar a abertura.
  let fila = tirarAvisosAntigos().catch((e) => anotarErro('avisos antigos', e));

  const estado = (aviso, ir) => montarEstado(est, previa ? previa.versao : '', aviso, ir);
  // Foto lenta não segura a tela.
  const carregar = (h) => noMaximo(Promise.resolve(wv.loadHTML(h)).catch((e) => anotarErro('loadHTML', e)), 4000);

  async function abrirPrevia() {
    if (!previa) previa = await obterPrevia(ctx);
    if (fechada) return;
    const h = montarPrevia(previa); // antes de trocar: se falhar, a tela de agora continua valendo
    naPrevia = true;
    await carregar(h);
  }
  async function abrirFila() {
    if (!naPrevia) return;
    await guardarEstado().catch((e) => anotarErro('salvar o estado', e)); // o que a página salvou por último
    if (fechada) return;
    const h = html(estado(), ponteFila);
    naPrevia = false;
    await carregar(h);
  }
  // O texto vem por aqui, e não pelo endereço do pedido, que tem limite de tamanho.
  async function guardarEstado() {
    salvando = false;
    if (!naPrevia || !mostrada) return;
    const s = await noMaximo(Promise.resolve(wv.evaluateJavaScript('window.__estadoTT || ""', false)).catch(() => null), 2000);
    if (typeof s === 'string' && s && s.length <= PREVIA_ESTADO_MAX) gravar('previa-estado', JSON.parse(s));
  }

  async function rodarNaPagina(funcao, dados) {
    if (fechada || !mostrada || naPrevia) return; // nada de evaluateJavaScript antes do present; o app novo não recebe dados
    const js = 'window.' + funcao + ' ? window.' + funcao + '(' + serializar(dados) + ') : 0';
    await noMaximo(Promise.resolve(wv.evaluateJavaScript(js, false)).catch(() => null), 2000);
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
      if (p.acao === 'previa') return void await abrirPrevia();
      r = atender(p, est);
    } catch (e) {
      anotarErro(p.acao, e);
      r = { aviso: 'Não deu: ' + limparTexto((e && e.message) || e) };
    }
    await rodarNaPagina('receber', estado(r.aviso, r.ir));
    if (p.acao === 'atualizar' || p.acao === 'ligarFila') tentarFila();
  }

  // Com o TT aberto a fila não espera o widget: liberou, sai. Vale também com o app novo na tela.
  function tentarFila() {
    const f = lerFila();
    if (fechada || ANDANDO.publicar || !f.ligada || !escolherAd(f.itens).item || adLivreEm() || pausaAte() || Date.now() < filaEspera || travada()) return;
    porFora({ acao: 'filaAgora' });
  }

  // O que usa a rede: por fora da fila de pedidos, um de cada por vez (toque duplo não repete); só a resposta entra nela.
  const PORFORA = {
    pegarFrase: () => pegarFrase(),
    verificar: () => verificarFrase(),
    publicar: (p) => publicarAnuncio(est, p.k),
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
    ANDANDO[nome] = true;
    const mostrar = (aviso) => {
      fila = fila.then(() => rodarNaPagina('receber', estado(aviso))).catch((e) => anotarErro(nome, e));
    };
    mostrar();
    PORFORA[nome](p).catch((e) => {
      anotarErro(nome, e);
      return 'Não deu: ' + limparTexto((e && e.message) || e);
    }).then((aviso) => {
      delete ANDANDO[nome];
      mostrar(aviso);
    });
  }

  wv.shouldAllowRequest = (req) => {
    const url = (req && req.url) || '';
    if (naPrevia) {
      if (url.indexOf(PONTE) === 0) {
        const acao = lerPedido(url, PONTE).acao;
        if (acao === 'fila') fila = fila.then(abrirFila).catch((e) => anotarErro('abrir a fila', e));
        if (acao === 'salvar' && !salvando) {
          salvando = true; // vários pedidos juntos viram uma gravação só, com o último texto
          fila = fila.then(guardarEstado).catch((e) => anotarErro('salvar o estado', e));
        }
        return false;
      }
      return !/^[a-z][a-z0-9+.-]*:/i.test(url) || /^(about|applewebdata|data|blob):/i.test(url); // não navega para lugar nenhum
    }
    if (url.indexOf(ponteFila) !== 0) return url.indexOf(PONTE) !== 0;
    const p = lerPedido(url, ponteFila);
    if (p.t === ultimo) return false; // o mesmo pedido duas vezes
    ultimo = p.t;
    if (p.acao !== 'filaAgora' && Object.prototype.hasOwnProperty.call(PORFORA, p.acao)) porFora(p);
    else fila = fila.then(() => responder(p)).catch((e) => anotarErro('tela', e));
    return false;
  };

  // Abre direto no app novo. Veio de um aviso da fila, ou não há página nem cópia: abre a fila de verdade.
  let aviso = ctx.aviso;
  if (!objeto(args.queryParameters).fila) {
    try {
      await abrirPrevia();
    } catch (e) {
      anotarErro('app novo', e);
      naPrevia = false;
      aviso = 'Não deu para abrir o app novo: ' + ((e && e.message) || e);
    }
  }
  if (!naPrevia) await carregar(html(estado(aviso), ponteFila));
  const tela = wv.present(true);
  mostrada = true;
  fila = fila.then(guardarEstado).catch((e) => anotarErro('salvar o estado', e)); // o que a página salvou ao carregar
  const relogio = Timer.schedule(30000, true, tentarFila);
  tentarFila();
  await tela;
  fechada = true;
  relogio.invalidate();
  // Anúncio no meio do envio: espera a resposta para gravar o resultado.
  for (let k = 0; (ANDANDO.publicar || ANDANDO.filaAgora) && k < 80; k++) await esperar(1000);
  await noMaximo(fila, 5000); // termina de gravar o que faltou
}

const CSS = `
:root{color-scheme:dark;--preto:#000;--carvao:#0e0e10;--grafite:#1c1c20;--risco:#2e2e34;--luz:#f5f5f7;--cinza:#a0a0a8;
  --menta:#7ee0ae;--laranja:#ff9f5a}
*{box-sizing:border-box;-webkit-tap-highlight-color:transparent}
html{background:var(--preto);-webkit-text-size-adjust:100%}
body{margin:0;overflow:hidden;color:var(--luz);font:600 15px/1.35 ui-rounded,"SF Pro Rounded",-apple-system,system-ui,sans-serif;font-variant-numeric:tabular-nums}
/* Cada tela rola sozinha; escondida com visibility, guarda onde ele parou. */
.tela{position:fixed;top:0;left:0;right:0;bottom:0;overflow-x:hidden;overflow-y:auto;visibility:hidden;background:var(--preto);
  padding:max(18px,env(safe-area-inset-top)) max(12px,env(safe-area-inset-right)) calc(28px + env(safe-area-inset-bottom)) max(12px,env(safe-area-inset-left))}
.tela.on{visibility:visible}
.coluna{display:flex;flex-direction:column;gap:12px;max-width:560px;margin:0 auto}
h2,h3,p{margin:0;padding:0}
h2{font-size:17px;font-weight:800;line-height:1.15}
h3{font-size:14px;font-weight:700;line-height:1.2}
button{margin:0;min-height:44px;padding:0 14px;border:0;border-radius:14px;background:var(--grafite);color:var(--luz);font:inherit;font-weight:800;touch-action:manipulation}
button:active{transform:scale(.97)}
button:focus-visible,input:focus-visible{outline:3px solid var(--luz);outline-offset:2px}
button:disabled{opacity:.45}
.mini{font-size:13px;line-height:1.3}
.cinza{color:var(--cinza)}.verde{color:var(--menta)}.risco{color:var(--laranja)}
.grande{min-height:60px;border-radius:20px;background:var(--menta);color:#000;font-size:20px;font-weight:900}
.parar{background:var(--laranja)}
.dupla{display:flex;gap:8px}
.dupla button{flex:1}
.linha{display:flex;align-items:center;justify-content:space-between;gap:10px}
.cab{display:flex;align-items:center;gap:12px}
.cab button{flex:none}
.cab h2{font-size:26px;font-weight:900;letter-spacing:-.02em}
.resumo{display:flex;flex-direction:column;gap:10px;padding:14px;border-radius:20px;background:var(--carvao);border:1px solid var(--risco)}
.conta{display:flex;flex-direction:column}
.conta b{font-size:52px;font-weight:900;line-height:1;letter-spacing:-.03em}
.conta.frase2 b{font-size:28px;line-height:1.1}
.frase{padding:14px;border-radius:16px;background:var(--grafite);font-size:17px;overflow-wrap:anywhere;-webkit-user-select:text;user-select:text}
.adf{display:flex;flex-direction:column;gap:10px}
.adf.off .troca{opacity:.45}
.adf .linha>span{min-width:0}
.adf .chip{flex:none}
.chip.on{background:var(--menta);color:#000}
.troca{display:flex;flex-wrap:wrap;align-items:center;gap:6px;width:100%;padding:6px;text-align:left}
.tags{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}
.tags button.on,.chave.on{background:var(--luz);color:#000}
.chave{width:100%;text-align:left}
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
input{width:100%;min-height:50px;padding:0 16px;border:2px solid var(--risco);border-radius:16px;background:var(--grafite);color:var(--luz);font:inherit;font-size:17px;-webkit-appearance:none;appearance:none}
input::placeholder{color:var(--cinza)}
.escolha{display:flex;align-items:center;gap:10px;width:100%;margin-bottom:6px;padding:6px 12px 6px 6px;border-radius:16px;text-align:left}
.escolha>span:nth-child(2){flex:1;min-width:0}
.escolha .nm{font-size:15px}
.escolha>b{font-size:24px;color:var(--menta)}
.nada{display:flex;flex-direction:column;gap:6px;padding:10px 4px}
.nada b{font-size:22px;font-weight:900;line-height:1.15}
.it{display:flex;align-items:center;gap:8px;padding:5px 0}
.it>div:last-child{min-width:0}
.it small{display:block;font-size:12px;color:var(--cinza)}
.toast{position:fixed;left:16px;right:16px;top:calc(12px + env(safe-area-inset-top));z-index:5;max-width:420px;margin:0 auto;padding:14px 18px;border-radius:18px;background:var(--luz);color:#000;font-weight:800;text-align:center;pointer-events:none;opacity:0;transform:translateY(-12px);transition:opacity .18s,transform .18s}
.toast.on{opacity:1;transform:none}
@media (prefers-reduced-motion:reduce){.toast{transition:none}button:active{transform:none}}
`;

// Roda DENTRO da página (injetada por toString): não usa nada de fora dela.
function pagina(PONTE, S) {
  var abertos = {}; // partes que ele abriu: 'ad<id>', 'apagar', 'previa'
  var tela = 'fila';
  var lado = 'adQuero'; // lado que a tela de escolher preenche
  var busca = { q: '', itens: [] };
  var ocupado = 0; // até quando (ms) espera a resposta de um pedido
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

  function cab(titulo, volta) {
    return '<div class="cab"><button type="button" data-ir="' + volta + '">Voltar</button><h2>' + titulo + '</h2></div>';
  }
  function foto(i) {
    return '<span class="ft">' + (i.foto ? '<img src="' + e(i.foto) + '" alt="">' : e(i.nome.charAt(0))) + '</span>';
  }
  function preco(i) {
    return i.value != null ? num(i.value) : 'RAP ' + num(i.rap);
  }
  function dif(p) {
    var s = Math.abs(p).toFixed(1).replace('.', ',') + '%';
    return '<b class="' + (p > 0.049 ? 'verde' : p < -0.049 ? 'risco' : '') + '">' + (p > 0.049 ? '+' + s : p < -0.049 ? '-' + s : '0%') + '</b><span class="cinza">' +
      (p > 0.049 ? 'a mais para você' : p < -0.049 ? 'você paga a mais' : 'trade igual') + '</span>';
  }
  function nada(titulo, texto) {
    return '<div class="nada"><b>' + titulo + '</b><p class="cinza">' + texto + '</p></div>';
  }
  var SEMDADOS = nada('Abra o Trade Helper primeiro', 'O TT usa os itens que ele guarda. Depois volte e releia.') + '<button type="button" data-a="reler">Reler dados do Trade Helper</button>';

  // ----- Acesso ao Rolimon's -----
  // Um passo por vez: pegar a frase, pôr na bio, conferir.
  function conectar() {
    var a = S.ad;
    var h = '<div class="resumo"><h2>Conectar o Rolimon\'s</h2>';
    var parado = a.andando ? ' disabled' : '';
    if (!a.cofre) return h + '<p>O TT não alcança o cofre do iPhone, onde o acesso ficaria guardado. Mande um print no chat.</p></div>';
    if (!a.frase) {
      h += "<p>O Rolimon's confere que a conta é sua com uma frase na bio. O TT não entra na sua conta do Roblox.</p>" +
        '<button type="button" class="grande" data-a="pegarFrase"' + parado + '>' + (a.andando === 'frase' ? 'Pegando…' : 'Pegar a frase') + '</button>';
    } else {
      h += '<p>Cole esta frase na bio do seu perfil do Roblox e salve. Depois volte aqui.</p><div class="frase">' + e(a.frase) + '</div>' +
        '<button type="button" data-a="copiarFrase">Copiar a frase</button>' +
        '<button type="button" class="grande" data-a="verificar"' + parado + '>' + (a.andando === 'verificar' ? 'Conferindo…' : 'Já coloquei') + '</button>' +
        '<button type="button" data-a="pegarFrase"' + parado + '>Trocar a frase (esta deixa de valer)</button>';
    }
    return h + (a.falha ? '<p class="risco">Não deu: ' + e(a.falha) + '</p>' : '') + '</div>';
  }

  // ----- Fila de verdade -----
  // O relogio() preenche a .conta, de segundo em segundo.
  function topoFila() {
    var F = S.fila;
    return '<div class="resumo"><div class="conta" role="timer"><span></span><b></b></div>' +
      '<p>Anúncios em 24 h: <b>' + S.ad.em24 + ' de ' + S.ad.maxDia + '</b></p>' +
      (S.ad.espera ? '<p>' + {
        tempo: "Já houve um anúncio há pouco, talvez feito fora do TT. O TT não sabe quanto falta e só tenta de novo depois das " + S.ad.livre + '.',
        dia: "O Rolimon's recusou pelo limite do dia. O TT tenta o mesmo anúncio de hora em hora.",
        duvida: "O Rolimon's mandou esperar, sem dizer por quê. O TT tenta o mesmo anúncio de hora em hora.",
        cheio: 'Os ' + S.ad.maxDia + ' das últimas 24 h já saíram. A fila continua sozinha quando abrir vaga.'
      }[S.ad.espera] + '</p>' : '') +
      (!F.ligada && F.desligou ? '<p class="risco">Fila parada: ' + e(F.desligou) + '.</p>' : '') +
      '<div class="mini cinza">' + (F.proximo ? '<p>Próximo: ' + e(F.proximo) + '</p>' : '') + (F.ultimo ? '<p>Último: ' + e(F.ultimo) + '</p>' : '') +
      (F.pulou ? '<p>Não tentou: ' + e(F.pulou) + '</p>' : '') + '</div></div>' +
      (F.ligada ? '<button type="button" class="grande parar" data-a="pararFila">Desligar a fila</button>'
        : '<button type="button" class="grande" data-a="ligarFila"' + (F.proximo ? '' : ' disabled') + '>Ligar a fila</button>');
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
    var C = S.caca;
    var h = '<div class="cab"><button type="button" data-a="previa">Voltar ao app</button><h2>Fila de verdade</h2></div>' +
      '<p class="mini cinza">Aqui nada é de exemplo: os anúncios saem no seu Rolimon\'s.' + (S.versao ? ' Versão ' + e(S.versao) + '.' : '') + '</p>';
    if (S.falta || !S.ad.eu) return h + SEMDADOS;
    if (!S.ad.conectado) h += conectar();
    else {
      h += F.itens.length ? topoFila() + F.itens.map(function (x, k) { return cartaoAd(x, k, F.itens.length); }).join('') +
        (F.itens.length < F.max ? '<button type="button" data-a="novoAd">Montar outro anúncio</button>' : '<p class="cinza">A fila está cheia.</p>') +
        '<p class="mini cinza">Sai 1 por vez, com 15 min ou mais entre eles: na hora com o TT aberto, ou quando o iPhone atualiza o widget.</p>'
        : nada('A fila está vazia', 'Monte vários anúncios e o TT publica um de cada vez.') + '<button type="button" class="grande" data-a="novoAd">Montar anúncio</button>';
    }
    h += '<div class="resumo"><button type="button" class="chave' + (C.ligado ? ' on' : '') + '" data-a="cacador" aria-pressed="' + C.ligado + '">' + (C.ligado ? '✓ Caçar overpay pelo widget' : 'Caçar overpay pelo widget') + '</button>' +
      '<p class="mini cinza">' + (C.ultima ? 'Última leitura: ' + e(C.ultima) + '.' : 'Ainda não leu os anúncios.') + '</p></div>';
    if (!S.ad.conectado) return h;
    return h + (abertos.apagar ? '<div class="dupla"><button type="button" data-a="apagarAcesso">Apagar mesmo</button><button type="button" data-abre="apagar">Manter</button></div>'
      : '<button type="button" data-abre="apagar">Apagar o acesso ao Rolimon\'s</button>');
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

  // ----- Montar anúncio -----
  function itensDe(l) { return l === 'adDou' ? S.ad.trade.dou.itens : S.ad.trade.quero.itens; }
  function maxDe(l) { return S.ladoMax - (l === 'adQuero' ? S.ad.tags.length : 0); }
  function ladoMontar(l, titulo, x) {
    var h = x.itens.map(function (i) {
      return '<button type="button" class="vaga" data-a="tirar" data-lado="' + l + '" data-id="' + e(i.id) + '" aria-label="Tirar ' + e(i.nome) + '">' +
        foto(i) + '<span class="nm">' + e(i.nome) + '</span><span class="cinza">' + preco(i) + '</span></button>';
    }).join('');
    if (x.itens.length < maxDe(l)) h += '<button type="button" class="vaga mais" data-ir="escolher" data-lado="' + l + '" aria-label="Adicionar item">+</button>';
    return '<div class="lado"><h3>' + titulo + '</h3><b class="tot">' + num(x.value) + '</b><span class="mini cinza">RAP ' + num(x.rap) + '</span><div class="vagas">' + h + '</div></div>';
  }
  function tAnunciar() {
    var a = S.ad;
    var T = a.trade;
    var h = cab(a.edita ? 'Editar anúncio' : 'Montar anúncio', 'fila');
    if (S.falta) return h + SEMDADOS;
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

  function tEscolherTopo() {
    return cab(lado === 'adDou' ? 'O que você dá' : 'O que você quer', 'anunciar') + '<p class="cinza">' + itensDe(lado).length + ' de ' + maxDe(lado) + ' escolhidos</p>';
  }
  function tLista() {
    var q = $('busca').value.trim();
    var ja = itensDe(lado);
    var meu = lado === 'adDou';
    var itens;
    var titulo = '';
    if (meu) {
      itens = S.inv.filter(function (i) { return i.nome.toLowerCase().indexOf(q.toLowerCase()) >= 0; });
      if (!itens.length) return nada(q ? 'Nada com esse nome' : 'Nenhum item livre', q ? 'Tente outro pedaço do nome.' : 'Itens em hold ou desmarcados no Trade Helper não aparecem.');
    } else if (q.length < 2) {
      itens = S.alvos;
      titulo = '<h3 class="cinza" style="margin-bottom:8px">Seus alvos</h3>';
      if (!itens.length) return nada('Digite o nome do item', 'Os alvos que você marcar no Trade Helper aparecem aqui.');
    } else {
      if (busca.q !== q) return '<p class="cinza">Buscando…</p>';
      itens = busca.itens;
      if (!itens.length) return nada('Nada com esse nome', 'Tente outro pedaço do nome ou a sigla.');
    }
    return titulo + itens.map(function (i) {
      var usados = ja.filter(function (x) { return x.id === i.id; }).length;
      var fim = ja.length >= maxDe(lado) || (meu && usados >= i.livres);
      return '<button type="button" class="escolha" data-a="por" data-lado="' + lado + '" data-id="' + e(i.id) + '"' + (fim ? ' disabled' : '') + '>' + foto(i) +
        '<span><span class="nm">' + e(i.nome) + '</span><span class="mini cinza">' + (i.value != null ? 'Value ' + num(i.value) + ', ' : '') + 'RAP ' + num(i.rap) +
        (i.livres > 1 ? ', ' + i.livres + ' cópias' : '') + '</span>' + (i.projected ? ' <span class="mini risco">projected</span>' : '') + '</span><b>' + (usados ? '✓' + (usados > 1 ? usados : '') : '+') + '</b></button>';
    }).join('');
  }

  // Só troca a parte que mudou; a rolagem fica onde ele deixou.
  var feito = {};
  function por(id, h) {
    if (feito[id] === h) return;
    feito[id] = h;
    $(id).innerHTML = h;
  }
  function desenhar() {
    por('fila', tFila());
    por('anunciar', tAnunciar());
    if (tela === 'escolher') {
      por('esc-topo', tEscolherTopo());
      por('lista', tLista());
    }
    relogio();
  }
  function ir(nova) {
    if (nova === tela) return;
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    $('t-' + tela).classList.remove('on');
    tela = nova;
    if (nova === 'escolher') $('busca').value = '';
    abertos.previa = abertos.apagar = false;
    desenhar();
    if (nova === 'escolher') $('t-escolher').scrollTop = 0; // conteúdo novo começa no topo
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
    if (lado === 'adDou' || r.q !== $('busca').value.trim()) return 1; // já digitou outra coisa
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
    if (lado === 'adQuero' && q.length >= 2 && busca.q !== q) tempoBusca = setTimeout(function () { pedir('buscar', { q: q }); }, 250);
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
    // Um pedido por vez; se a resposta não vier, libera (abrir o app novo pode baixar a página e demora mais).
    if (!acao || Date.now() < ocupado) return;
    ocupado = Date.now() + (acao === 'previa' ? 30000 : 5000);
    abertos.apagar = false;
    if (acao === 'previa') {
      b.textContent = 'Abrindo…';
      feito.fila = null; // redesenha mesmo se o resultado for igual
    }
    var d = {};
    ['id', 'r', 'k', 'lado'].forEach(function (k) {
      var v = b.getAttribute('data-' + k);
      if (v !== null) d[k] = v;
    });
    pedir(acao, d);
  });
  // Voltou da tela bloqueada: o widget pode ter publicado.
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'visible') pedir('atualizar');
  });

  setInterval(relogio, 1000);
  // O widget pode publicar com a tela aberta.
  setInterval(function () {
    if ((S.ad.livre || S.fila.ligada) && document.visibilityState === 'visible' && Date.now() > ocupado) pedir('atualizar');
  }, 30000);

  desenhar();
  if (S.aviso) toast(S.aviso);
}

function html(estado, ponte) {
  const camada = (id, dentro, on) => '<div class="tela' + (on ? ' on' : '') + '" id="t-' + id + '">' + dentro + '</div>';
  return '<!doctype html><html lang="pt-BR"><head><meta charset="utf-8">' +
    '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"><title>Fila de verdade</title><style>' + CSS + '</style></head><body>' +
    camada('fila', '<div class="coluna" id="fila"></div>', true) +
    camada('anunciar', '<div class="coluna" id="anunciar"></div>') +
    camada('escolher', '<div class="coluna"><div class="coluna" style="width:100%" id="esc-topo"></div>' +
      '<input id="busca" type="search" placeholder="Nome do item" aria-label="Nome do item" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false">' +
      '<div id="lista"></div></div>') +
    '<div class="toast" id="toast" role="status" aria-live="polite"></div>' +
    '<script>(' + pagina.toString() + ')(' + serializar(ponte) + ',' + serializar(estado) + ');</script></body></html>';
}

async function executar(ctx) {
  DIR = ctx.dir;
  if (!ctx.origem) return abrirTela(ctx);
  if (ctx.origem !== 'widget') return; // automação antiga ainda ligada no iPhone: não faz nada
  try {
    await rodarNoWidget();
  } catch (e) {
    anotarErro('widget', e);
  }
  Script.setWidget(montarWidget());
}

module.exports = { executar };
