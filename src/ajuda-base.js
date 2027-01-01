// Motor da fila de anúncios (v9, aba Anúncios > Meus). O nome do arquivo é antigo: o loader só
// carrega o que está na lista do versao.json. Roda no app e no widget, também no modo leve:
// por isso só usa o api.js. A página da fila é a ajuda-telas.js.
//
// dados/fila.json (por conta): { v: 2, ligada, itens: [{ k, dou, quer, tags }], off: { k: 1 }, par: { k: 'hold' | 'saiu' },
//   saiu: { k: ms }, pausa: ms, frase: { u, f }, sites: { roli: { saidas: [{ t, r, k, dou }], vez: { k: ms }, ult, livre,
//   falhas, parou, fora }, rout: o mesmo e { conta, limite, feitos, feitosEm, wAte, w, soTags } } }. Chega desligada: só sai anúncio depois que ele liga.
const api = require('api');

const MIN = 60000;
const HORA = 60 * MIN;
const DIA = 24 * HORA;
const ENTRE_MS = 15 * MIN;
const MAX_DIA = 60; // por site, em 24 h corridas
const RAZAO = 5; // o Rolimon's recusa pedido acima de 5x a oferta
const TAGS = ['any', 'demand', 'rares', 'upgrade', 'downgrade', 'adds', 'robux', 'rap', 'wishlist'];
const ARQ = 'fila';
const ARQ_TRAVA = 'fila_trava';
const URL_ROLI = 'https://api.rolimons.com/';
const COFRE_CHAVE = 'trade-test-rolimons'; // a mesma do TT: o acesso de lá serve aqui

const objeto = (x) => (x && typeof x === 'object' && !Array.isArray(x) ? x : {});
const lista = (x) => (Array.isArray(x) ? x : []);

function comTempo(p, ms) {
  return Promise.race([p, new Promise((ok, erro) => { Timer.schedule(ms, false, () => erro(new Error('sem resposta a tempo'))); })]);
}

// ---------- Arquivo ----------
function ler(store) {
  const d = objeto(store.ler(ARQ));
  // v 2: só anúncio criado por ele. Os que o app montava sozinho saem e a fila desliga; a conta
  // das 24 h, as esperas e os acessos ficam.
  if (d.v !== 2) Object.assign(d, { v: 2, ligada: false, itens: [], off: {}, par: {}, saiu: {} });
  d.itens = lista(d.itens);
  for (const c of ['off', 'par', 'saiu', 'sites']) d[c] = objeto(d[c]);
  for (const s of Object.keys(SITES)) {
    const x = (d.sites[s] = objeto(d.sites[s]));
    x.saidas = lista(x.saidas);
    x.vez = objeto(x.vez);
  }
  return d;
}
// Lê, muda e grava de uma vez: o app e o widget mexem no mesmo arquivo. Erro em fn = nada muda.
function mudar(store, fn) {
  const d = ler(store);
  const r = fn(d);
  store.gravar(ARQ, d);
  return r;
}

// Uma execução por vez (app ou widget). Se ela morrer, a trava vence sozinha.
function pegarTrava(store, ms) {
  const t = objeto(store.ler(ARQ_TRAVA));
  if (t.ate > Date.now() && t.ate < Date.now() + HORA) return null;
  const id = Date.now() + '-' + Math.random();
  const por = (ate) => store.gravar(ARQ_TRAVA, { id, ate });
  por(Date.now() + ms);
  const minha = () => {
    const x = objeto(store.ler(ARQ_TRAVA));
    return x.id === id && x.ate > Date.now();
  };
  return {
    minha,
    renovar() {
      if (!minha()) return false;
      por(Date.now() + ms);
      return true;
    },
    soltar() {
      if (minha()) por(0);
    },
  };
}

// ---------- Anúncio ----------
// A chave é o próprio anúncio: "itens que dá|itens que quer|tags".
function deChave(k) {
  const p = String(k).split('|').map((x) => x.split(',').filter(Boolean));
  if (p.length !== 3) return null;
  const [dou, quer, tags] = p;
  const ids = dou.concat(quer);
  if (!dou.length || dou.length > 4 || !(quer.length + tags.length) || quer.length + tags.length > 4) return null;
  if (!ids.every((x) => /^\d{1,20}$/.test(x)) || !tags.every((x) => TAGS.indexOf(x) >= 0)) return null;
  return { k: p.map((l) => l.slice().sort().join()).join('|'), dou, quer, tags };
}
const ladoDe = (a) => a.k.split('|')[0];
const pedeDe = (a) => a.k.slice(a.k.indexOf('|') + 1);

// ---------- Espera e limite ----------
// O que o TT antigo publicou também conta para as 24 h e os 15 min do Rolimon's (só leitura).
function doTT() {
  try {
    const fm = FileManager.local();
    const p = fm.joinPath(fm.libraryDirectory(), 'trade-test/tradead.json');
    const d = fm.fileExists(p) ? objeto(JSON.parse(fm.readString(p))) : {};
    return { livre: Number(objeto(d.post).livre) || 0, saidas: lista(d.saidas).filter((x) => x && x.t > 0) };
  } catch (e) {
    return { livre: 0, saidas: [] };
  }
}
function em24h(d, s) {
  return d.sites[s].saidas.concat(s === 'roli' ? doTT().saidas : []).filter((x) => Date.now() - x.t < DIA).sort((a, b) => a.t - b.t);
}
// ms em que o site pode receber o próximo (0 = já).
function espera(d, s) {
  const x = d.sites[s];
  const l = em24h(d, s);
  const max = Math.min(MAX_DIA, Number(x.limite) || MAX_DIA);
  const cheio = l.length >= max ? l[l.length - max].t + DIA : 0;
  const ate = Math.max(Number(x.livre) || 0, cheio, s === 'roli' ? doTT().livre : 0);
  return ate > Date.now() ? ate : 0;
}
// O ligado que saiu há mais tempo neste site, sem repetir os itens nem o pedido do anterior.
function escolher(d, s, vale) {
  const x = d.sites[s];
  const ult = objeto(x.ult);
  const l = d.itens.filter((a) => !d.off[a.k] && SITES[s].quando(a, x) <= Date.now() && vale(a));
  l.sort((a, b) => (x.vez[a.k] || 0) - (x.vez[b.k] || 0));
  return l.find((a) => ladoDe(a) !== ult.dou && pedeDe(a) !== ult.pede) || l.find((a) => ladoDe(a) !== ult.dou) || l[0] || null;
}

// ---------- Acesso do Rolimon's (Keychain) ----------
let visto = ''; // só na memória, para limpar() tirar de qualquer texto
function lerAcesso(u) {
  try {
    if (typeof Keychain === 'undefined' || !Keychain.contains(COFRE_CHAVE)) return null;
    const a = objeto(JSON.parse(Keychain.get(COFRE_CHAVE)));
    if (String(a.u) !== String(u) || !/^[^;\s]+$/.test(a.v || '')) return null;
    visto = a.v;
    return a.v;
  } catch (e) {
    return null; // iPhone bloqueado: tenta na próxima
  }
}
function limpar(s) {
  let t = String(s || '');
  if (visto) t = t.split(visto).join('***');
  return t.replace(/_RoliVerification\S*/gi, '***').replace(/[A-Za-z0-9_-]{24,}/g, '***').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 120);
}
function acessoDaResposta(resposta) {
  const x = objeto(resposta);
  const c = lista(x.cookies).find((k) => k && k.name === '_RoliVerification');
  let v = c ? String(c.value || '') : '';
  const h = objeto(x.headers);
  for (const k of Object.keys(h)) {
    const m = !v && /^set-cookie$/i.test(k) && /_RoliVerification=([^;,\s]+)/.exec(String(h[k]));
    if (m) v = m[1];
  }
  return /^[^;\s]+$/.test(v) ? v : null;
}

// ---------- Rede ----------
// Que espera o Rolimon's pediu: 'tempo' (os 15 min), 'dia' (o limite), 'duvida' ou ''.
function tipoEspera(status, msg) {
  if (/captcha/i.test(msg)) return '';
  const dia = /daily|per day|a day|today|tomorrow|24.?h/i.test(msg);
  const min = /cooldown|too soon|recently|\bminutes?\b/i.test(msg);
  const lim = /\blimit\b|too many|exceeded/i.test(msg);
  if (dia && !min) return 'dia';
  if (min && !dia && !lim) return 'tempo';
  return dia || min || lim || status === 429 || /\bwait\b/i.test(msg) ? 'duvida' : '';
}
// Pedido da conta no Rolimon's, no ritmo e na pausa do app inteiro. antes() roda colado ao envio.
// Devolve { status, j, msg, bloqueio, resposta }; j = null se não veio JSON.
async function pedirRoli(caminho, o) {
  const url = URL_ROLI + caminho;
  api.checarBloqueio(url);
  await api.pausarRede('rolimons');
  api.checarBloqueio(url);
  const r = new Request(url);
  r.method = o.post ? 'POST' : 'GET';
  r.timeoutInterval = o.segundos;
  r.headers = { accept: 'application/json' };
  if (o.post) r.headers = { accept: 'application/json', 'content-type': 'application/json' };
  if (o.acesso) {
    r.headers = Object.assign({ Cookie: '_RoliVerification=' + o.acesso }, r.headers);
    r.onRedirect = () => null; // nunca segue para outro endereço com o acesso
  }
  if (o.corpo) r.body = JSON.stringify(o.corpo);
  if (o.antes) o.antes();
  const texto = String(await comTempo(r.loadString(), (o.segundos + 5) * 1000) || '');
  const status = r.response ? r.response.statusCode : 0;
  let j = null;
  try {
    j = JSON.parse(texto);
  } catch (e) {
    // página no lugar do JSON
  }
  if (!j || typeof j !== 'object') j = null;
  const msg = j ? limpar(j.error || j.message) : '';
  const desafio = !j && /just a moment|cloudflare|attention required|captcha/i.test(texto.slice(0, 8000));
  const pediuEspera = status === 429 && !!o.corpo && !!j && !!tipoEspera(status, msg);
  const bloqueio = desafio || (status === 429 && !pediuEspera) || status === 503 || (status === 403 && !j);
  if (bloqueio) api.marcarBloqueio(desafio ? 'desafio do site' : 'HTTP ' + status);
  return { status, j, msg, bloqueio, resposta: r.response };
}

// Cópias livres agora: a lista do Rolimon's (a do Roblox tem itens que a conta já não tem) sem o
// que está em hold no Rolimon's ou no Roblox. null = não deu para conferir.
async function inventario(store, u, segundos) {
  let vivo = false; // a lista do Roblox é de agora
  const roblox = (async () => {
    try {
      const r = await comTempo(api.buscarTexto('https://inventory.roblox.com/v1/users/' + u + '/assets/collectibles?limit=100&sortOrder=Asc', 'application/json', segundos), (segundos + 3) * 1000);
      const j = JSON.parse(r.texto);
      if (Array.isArray(j.data) && !j.nextPageCursor) {
        vivo = true;
        return j.data;
      }
    } catch (e) {
      // usa o guardado
    }
    const g = objeto(store.ler('cache_inventario_' + u));
    return g.dados && Array.isArray(g.dados.itens) && Date.now() - g.salvoEm < 6 * HORA ? g.dados.itens : null;
  })();
  const [r, rb] = await Promise.all([pedirRoli('players/v1/playerassets/' + u, { segundos }).catch(() => ({})), roblox]);
  let assets = r.j && r.j.success ? objeto(r.j.playerAssets) : {};
  let holds = lista(objeto(r.j).holds);
  if (!rb) return null;
  if (!Object.keys(assets).length) {
    // Rolimon's em pausa não pode parar o outro site: a lista guardada, só com o que o Roblox confirma agora.
    const g = objeto(store.ler('cache_jogador_' + u));
    if (!vivo || !g.dados || !(Date.now() - g.salvoEm < 6 * HORA)) return null;
    const la = new Set(rb.map((x) => String(x.userAssetId)));
    assets = {};
    for (const id of Object.keys(objeto(g.dados.assets))) {
      const l = lista(g.dados.assets[id]).filter((x) => la.has(String(x)));
      if (l.length) assets[id] = l;
    }
    if (!Object.keys(assets).length) return null;
    holds = lista(g.dados.holds);
  }
  const hold = new Set(holds.map(String).concat(rb.filter((x) => x && x.isOnHold).map((x) => String(x.userAssetId))));
  const livres = {};
  for (const id of Object.keys(assets)) livres[id] = lista(assets[id]).filter((x) => !hold.has(String(x))).length;
  return livres;
}
// '' = pode sair; 'hold' ou 'saiu' = um item dele não está livre; 'pula' = não sai desta vez.
function porque(a, livres, ocultos, cat) {
  const n = {};
  for (const id of a.dou) n[id] = (n[id] || 0) + 1;
  for (const id of Object.keys(n)) {
    if (!(id in livres) || ocultos.indexOf(id) >= 0) return 'saiu';
    if (livres[id] < n[id]) return 'hold';
  }
  if (!a.quer.length) return '';
  // Pedindo item: precisa do catálogo (o modo leve do widget não tem) para não pedir projected.
  if (!cat || a.quer.some((id) => id in livres || !Array.isArray(cat[id]) || cat[id][7] === 1)) return 'pula';
  const soma = (ids) => ids.reduce((s, id) => s + (cat[id] ? (cat[id][3] > 0 ? cat[id][3] : cat[id][2]) : 0), 0);
  return soma(a.quer) > soma(a.dou) * RAZAO ? 'pula' : '';
}

// ---------- Envio ----------
// Grava a saída ANTES de enviar: se o iOS matar no meio, a espera e o limite já contam.
function marcar(store, s, a, trava) {
  if (!trava.renovar()) throw new Error('outra execução assumiu');
  return mudar(store, (d) => {
    if (!d.ligada || d.off[a.k] || !d.itens.some((i) => i.k === a.k) || d.sites[s].fora || espera(d, s)) throw new Error('mudou antes do envio');
    const x = d.sites[s];
    const t = Date.now();
    const era = { t, saiu: d.saiu[a.k] || 0 };
    x.saidas = x.saidas.filter((y) => t - y.t < 2 * DIA).concat([{ t, r: 'enviando', k: a.k, dou: a.dou }]);
    x.vez[a.k] = t;
    x.ult = { dou: ladoDe(a), pede: pedeDe(a) };
    x.livre = t + SITES[s].entre;
    d.saiu[a.k] = t;
    return era;
  });
}
// r = 'sim', 'talvez' (conta como publicado) ou 'nao' (não saiu).
function anotar(store, s, a, era, r, muda) {
  mudar(store, (d) => {
    const x = d.sites[s];
    const y = x.saidas.find((z) => z.t === era.t);
    if (!y) return; // trocou de conta no meio
    if (r === 'nao') {
      x.saidas = x.saidas.filter((z) => z !== y);
      if (era.saiu) d.saiu[a.k] = era.saiu;
      else delete d.saiu[a.k];
      if (muda.falha) {
        x.falhas = (Number(x.falhas) || 0) + 1;
        if (x.falhas >= 2) x.parou = 'recusou';
      }
    } else {
      y.r = r;
      x.falhas = 0;
    }
    if (muda.livre) x.livre = muda.livre;
    if (muda.parou) x.parou = muda.parou;
    if (muda.msg) x.msg = muda.msg;
  });
}

const ROLI = {
  entre: ENTRE_MS,
  quando: () => 0,
  noWidget: () => true,
  tem: (x, u) => !!lerAcesso(u),
  async enviar(store, u, a, trava, segundos) {
    const acesso = lerAcesso(u);
    if (!acesso) return;
    let era = null;
    let r;
    try {
      r = await pedirRoli('tradeads/v1/createad', {
        post: true, segundos, acesso,
        corpo: { player_id: Number(u), offer_item_ids: a.dou.map(Number), request_item_ids: a.quer.map(Number), request_tags: a.tags },
        antes: () => { era = marcar(store, 'roli', a, trava); },
      });
    } catch (e) {
      if (era) anotar(store, 'roli', a, era, 'talvez', { msg: 'sem resposta' });
      return;
    }
    const ok = r.status >= 200 && r.status < 300;
    const msg = r.msg || 'HTTP ' + r.status;
    if (ok && r.j && r.j.success !== false) return anotar(store, 'roli', a, era, 'sim', { msg });
    if (!r.bloqueio && (r.status >= 500 || (ok && !r.j))) return anotar(store, 'roli', a, era, 'talvez', { msg });
    if (r.status === 401 || /verif|unauthori|not logged|log ?in|session/i.test(r.msg)) return anotar(store, 'roli', a, era, 'nao', { parou: 'acesso', msg });
    if (r.bloqueio || r.status === 403 || /captcha/i.test(r.msg)) return anotar(store, 'roli', a, era, 'nao', { parou: 'bloqueio', msg });
    const tipo = tipoEspera(r.status, r.msg);
    if (tipo) return anotar(store, 'roli', a, era, 'nao', tipo === 'tempo' ? { msg } : { livre: Date.now() + HORA, msg });
    return anotar(store, 'roli', a, era, 'nao', { falha: true, livre: Date.now() + MIN, msg });
  },
};
// Cada site: entre (ms entre anúncios), quando(a, x) = ms em que o anúncio pode ir, noWidget(x),
// tem(x, u) = conectado, enviar(...).
const SITES = { roli: ROLI, rout: require('ajuda-script')({ mudar, marcar, anotar }) };

// Pode tentar agora? (sem rede)
function pronto(d, s, u, app) {
  const x = d.sites[s];
  if (s === 'roli' && api.estadoBloqueio()) return false;
  return !x.fora && !x.parou &&!espera(d, s) && (app || SITES[s].noWidget(x)) && SITES[s].tem(x, u) && !!escolher(d, s, () => true);
}
// No máximo 1 anúncio por site. app = aberto (senão, widget, com tempos curtos); cat = catálogo
// ou null. true = mexeu em alguma coisa.
async function rodar(store, u, app, cat) {
  u = String(u || '');
  const d = ler(store);
  if (!/^\d+$/.test(u) || !d.ligada || d.pausa > Date.now()) return false;
  const sites = Object.keys(SITES).filter((s) => pronto(d, s, u, app));
  if (!sites.length) return false;
  const trava = pegarTrava(store, app ? 3 * MIN : MIN);
  if (!trava) return false;
  try {
    let livres = null;
    try {
      livres = await inventario(store, u, app ? 15 : 4);
    } catch (e) {
      // sem conferir, não sai
    }
    if (!trava.minha()) return false;
    const ocultos = lista(objeto(store.ler('meusitens'))[u]).map(String);
    mudar(store, (x) => {
      if (!livres) x.pausa = Date.now() + 5 * MIN;
      else {
        x.par = {};
        for (const a of x.itens) {
          const m = porque(a, livres, ocultos, cat);
          if (m === 'hold' || m === 'saiu') x.par[a.k] = m;
        }
        if (!x.itens.some((a) => !x.off[a.k] && !porque(a, livres, ocultos, cat))) x.pausa = Date.now() + 5 * MIN;
      }
    });
    if (!livres) return true;
    for (const s of sites) {
      const a = escolher(ler(store), s, (i) => !porque(i, livres, ocultos, cat));
      try {
        if (a) await SITES[s].enviar(store, u, a, trava, app ? 45 : 10);
        else mudar(store, (x) => { x.sites[s].livre = Date.now() + 2 * MIN; }); // nenhum serve agora: não confere sem parar
      } catch (e) {
        // um site não segura o outro
      }
    }
    return true;
  } finally {
    trava.soltar();
  }
}

// Minutos até a próxima atualização do widget, ou null (fila parada: o de sempre).
function minutosWidget(store, u) {
  const d = ler(store);
  if (!d.ligada) return null;
  const l = Object.keys(SITES).filter((s) => !d.sites[s].fora && !d.sites[s].parou && SITES[s].tem(d.sites[s], String(u)));
  if (!l.length) return null;
  // wAte = quando o RoUtility tenta de novo no widget.
  const falta = Math.min(...l.map((s) => Math.max(espera(d, s), SITES[s].noWidget(d.sites[s]) ? 0 : d.sites[s].wAte) - Date.now()));
  return falta > 0 ? Math.min(30, falta / MIN + 0.1) : 15;
}

// ---------- Página ----------
function paraPagina(store, u) {
  u = String(u || '');
  const d = ler(store);
  const sites = {};
  for (const s of Object.keys(SITES)) {
    const x = d.sites[s];
    const tem = SITES[s].tem(x, u) && x.parou !== 'acesso';
    // O próximo; se todos esperam (RoUtility, por item), o que libera antes.
    const quando = (a) => SITES[s].quando(a, x);
    const prox = escolher(d, s, (a) => !d.par[a.k]) ||
      d.itens.filter((a) => !d.off[a.k] && !d.par[a.k] && quando(a) < Infinity).sort((a, b) => quando(a) - quando(b))[0];
    const noSite = x.feitosEm > Date.now() - HORA ? Number(x.feitos) || 0 : 0;
    sites[s] = {
      tem, on: tem && !x.fora, uso: Math.max(em24h(d, s).length, noSite), parou: x.fora ? '' : x.parou || '',
      em: Math.max(espera(d, s), Number(d.pausa) || 0, prox ? quando(prox) : 0), k: prox ? prox.k : '', soApp: !SITES[s].noWidget(x), soTags: !!x.soTags,
    };
  }
  return {
    ligada: !!d.ligada, sites, frase: objeto(d.frase).u === u ? d.frase.f : '',
    itens: d.itens.map((a) => ({ k: a.k, dou: a.dou, quer: a.quer, tags: a.tags, on: !d.off[a.k], t: d.saiu[a.k] || 0 })),
  };
}

const porAnuncio = (d) => [d.off, d.par, d.saiu].concat(Object.keys(SITES).map((s) => d.sites[s].vez));
const ACOES = {
  // Um anúncio criado ou editado por ele: k = como ficou, era = como estava (editar), v = ligado.
  salva(store, u, q) {
    const a = deChave(q.k);
    if (!a) return { falhou: true };
    mudar(store, (d) => {
      if (a.k !== q.era && d.itens.some((i) => i.k === a.k)) return;
      const n = d.itens.findIndex((i) => i.k === q.era);
      if (n >= 0) d.itens[n] = a;
      else d.itens.push(a);
      // Editado continua com a mesma vez no rodízio.
      if (n >= 0 && a.k !== q.era) {
        for (const m of porAnuncio(d)) {
          if (m[q.era]) m[a.k] = m[q.era];
          delete m[q.era];
        }
      }
      delete d.par[a.k];
      if (q.v === '0') d.off[a.k] = 1;
      else delete d.off[a.k];
      d.pausa = 0;
    });
  },
  // Só da lista do app: no site nada é apagado.
  apaga(store, u, q) {
    mudar(store, (d) => {
      d.itens = d.itens.filter((i) => i.k !== q.k);
      for (const m of porAnuncio(d)) delete m[q.k];
    });
  },
  auto(store, u, q) {
    mudar(store, (d) => {
      d.ligada = q.v === '1';
      d.pausa = 0;
    });
  },
  um(store, u, q) {
    mudar(store, (d) => {
      if (q.v === '1') delete d.off[q.k];
      else if (d.itens.some((i) => i.k === q.k)) d.off[q.k] = 1;
      d.pausa = 0;
    });
  },
  // Liga, desliga ou tenta de novo um site que já tem acesso.
  site(store, u, q) {
    if (!SITES[q.s]) return;
    mudar(store, (d) => {
      const x = d.sites[q.s];
      x.fora = q.v !== '1';
      x.falhas = 0;
      if (x.parou !== 'acesso') x.parou = '';
    });
  },
  entrar: (store, u) => SITES.rout.entrar(store, u),
  // Cada frase nova faz a anterior parar de valer: só com o toque dele.
  async frase(store, u) {
    const r = await pedirRoli('auth/v1/getphrase/' + u, { segundos: 20 });
    const f = r.j && r.j.success && typeof r.j.phrase === 'string' ? r.j.phrase.trim().slice(0, 300) : '';
    if (!f) return { falhou: true };
    mudar(store, (d) => { d.frase = { u, f }; });
  },
  copiar(store) {
    Pasteboard.copyString(String(objeto(ler(store).frase).f || ''));
    return { aviso: 'Frase copiada' };
  },
  async verificar(store, u) {
    if (typeof Keychain === 'undefined') return { falhou: true };
    const r = await pedirRoli('auth/v1/verifyphrase/' + u, { post: true, segundos: 30 });
    const v = r.j && r.j.success ? acessoDaResposta(r.resposta) : null;
    if (!v) return { falhou: true };
    Keychain.set(COFRE_CHAVE, JSON.stringify({ u, v }));
    mudar(store, (d) => {
      delete d.frase;
      Object.assign(d.sites.roli, { fora: false, parou: '', falhas: 0 });
    });
    return { aviso: 'Conectado. Pode tirar a frase da bio' };
  },
};
// Um pedido da página. Devolve { aviso, falhou }.
async function atender(store, u, q) {
  u = String(u);
  if (q.u !== u || !Object.prototype.hasOwnProperty.call(ACOES, q.a)) return {};
  return (await ACOES[q.a](store, u, q)) || {};
}

module.exports = { rodar, minutosWidget, paraPagina, atender };
