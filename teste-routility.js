// Teste RoUtility, rodada 1. Script separado do Trade Helper: cole num script novo do Scriptable.
// Senha, cookie e token nunca são lidos nem guardados. Só há código injetado em páginas de routility.io.
// No máximo 1 anúncio por toque, sem repetir sozinho.

const VERSAO = 'rodada 1, versão 3';
const HOST = 'routility.io';
const SITE = 'https://' + HOST;
const PONTE = 'https://teste-routility.invalid/';
const MIN = 60000;
const PAUSA_PADRAO = 30 * MIN;
const ITEM_PADRAO = '1365767'; // usado no teste 1 quando o inventário ainda não foi lido
const TAGS = ['any', 'demand', 'rares', 'rap', 'wishlist', 'robux', 'upgrade', 'downgrade', 'adds', 'projecteds'];

// ----- Memória do teste (só neste iPhone) -----
const FM = FileManager.local();
const ARQUIVO = FM.joinPath(FM.documentsDirectory(), 'teste-routility.json');
let st = {};
try {
  if (FM.fileExists(ARQUIVO)) st = JSON.parse(FM.readString(ARQUIVO)) || {};
} catch (e) {
  st = {};
}
for (const k of ['votos', 'pausas', 'res']) if (!st[k] || typeof st[k] !== 'object') st[k] = {};
for (const k of ['posts', 'erros']) if (!Array.isArray(st[k])) st[k] = [];

const EXECUCAO = Date.now(); // muda cada vez que o script abre
let andando = ''; // teste em andamento
let INV = null; // inventário público, só na memória

function salvar() {
  FM.writeString(ARQUIVO, JSON.stringify(st));
}
const esperar = (ms) => new Promise((ok) => { Timer.schedule(ms, false, () => ok(null)); });
const serializar = (x) => JSON.stringify(x === undefined ? null : x)
  .replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
const dois = (n) => (n < 10 ? '0' : '') + n;
function hora(ms) {
  const d = new Date(ms);
  return dois(d.getHours()) + ':' + dois(d.getMinutes());
}
function diaHora(ms) {
  const d = new Date(ms);
  return dois(d.getDate()) + '/' + dois(d.getMonth() + 1) + ' ' + hora(ms);
}

// Texto vindo de fora: curto e sem nada com cara de segredo.
function limpar(s) {
  return String(s === undefined || s === null ? '' : s)
    .replace(/\s+/g, ' ')
    .replace(/[^\s@]+@[^\s@]+/g, '[oculto]')
    .replace(/[A-Za-z0-9_.+\/=-]{24,}/g, '[oculto]')
    .slice(0, 160);
}
function nomesCampos(lista) {
  return (lista || []).slice(0, 18)
    .map((k) => (/token|cookie|secret|session|csrf|passw|auth|key|mail/i.test(k) ? '[oculto]' : limpar(k).slice(0, 24))).join(', ');
}
function anotarErro(onde, e) {
  st.erros.push(diaHora(Date.now()) + ' ' + onde + ': ' + limpar((e && e.message) || e));
  st.erros = st.erros.slice(-5);
  salvar();
}

// Segundos, milissegundos ou data em texto. null = não deu para ler.
function msDe(v) {
  if (v === null || v === undefined || v === '') return null;
  const n = Number(v);
  if (!isNaN(n)) return n > 1e12 ? n : n * 1000;
  const d = Date.parse(v);
  return isNaN(d) ? null : d;
}

// ----- Pausa: o site barrou, o teste para -----
function verPausa(grupo) {
  const p = st.pausas[grupo];
  return p && p.ate > Date.now() ? 'O site pediu pausa (' + p.motivo + '). Tente depois das ' + hora(p.ate) + '.' : '';
}
function pausar(grupo, motivo, segundos) {
  const s = Number(segundos);
  st.pausas[grupo] = { ate: Date.now() + (s > 0 ? Math.max(s * 1000, MIN) : PAUSA_PADRAO), motivo };
  salvar();
  return verPausa(grupo);
}

// ----- Pedidos sem login -----
async function pedir(url, corpo) {
  const r = new Request(url);
  r.timeoutInterval = 25;
  r.headers = { Accept: 'application/json' }; // no Rolimon's, igual ao app
  if (url.indexOf('rolimons.com') < 0) r.headers = { Accept: 'application/json', 'User-Agent': 'TradeHelper-teste/1 (uso pessoal)' };
  if (corpo) {
    r.method = 'POST';
    r.headers = Object.assign({}, r.headers, { 'Content-Type': 'application/json' });
    r.body = JSON.stringify(corpo);
  }
  const ini = Date.now();
  let texto = null;
  try {
    texto = await Promise.race([r.loadString(), esperar(30000)]);
  } catch (e) {
    texto = null;
  }
  const ms = Date.now() - ini;
  if (texto === null || texto === undefined) return { s: 0, ms, kb: 0, j: null };
  const resp = r.response || {};
  let j = null;
  try {
    j = JSON.parse(texto);
  } catch (e) {
    j = null;
  }
  const h = resp.headers || {};
  return { s: resp.statusCode || 0, ms, kb: Math.round(texto.length / 1024), j, depois: h['Retry-After'] || h['retry-after'] };
}

async function buscarUsuario(nome) {
  const r = await pedir('https://users.roblox.com/v1/usernames/users', { usernames: [nome], excludeBannedUsers: false });
  if (r.s !== 200) throw new Error('O Roblox não respondeu (' + r.s + ')');
  const u = r.j && r.j.data && r.j.data[0];
  if (!u) throw new Error('Usuário não encontrado');
  return { id: String(u.id), nome: u.name };
}

// Cópias que o Rolimon's lista: cópia -> item.
async function lerRolimons() {
  const pausa = verPausa('rolimons');
  if (pausa) throw new Error("a conferência no Rolimon's falhou. " + pausa);
  const r = await pedir('https://api.rolimons.com/players/v1/playerassets/' + st.user.id);
  if (r.s === 403 || r.s === 429 || r.s === 503) {
    throw new Error("a conferência no Rolimon's falhou. " + pausar('rolimons', "Rolimon's, erro " + r.s, r.depois || 300));
  }
  const j = r.j;
  if (r.s !== 200 || !j || !j.success || !j.playerAssets || j.playerPrivacyEnabled) {
    throw new Error("a conferência dos seus itens no Rolimon's falhou (" + (r.s || 'sem resposta') + '). Tente de novo.');
  }
  const copias = new Map();
  for (const id of Object.keys(j.playerAssets)) {
    for (const u of Array.isArray(j.playerAssets[id]) ? j.playerAssets[id] : []) copias.set(String(u), id);
  }
  return copias;
}

// Nome e RAP pelo catálogo do RoUtility. Sem resposta, o item entra só com o número.
async function lerNomes(ids) {
  const nomes = {};
  if (verPausa('ler')) return nomes;
  const r = await pedir(SITE + '/api/public/items');
  if (r.s === 401 || r.s === 403 || r.s === 429) pausar('ler', 'erro ' + r.s, r.depois);
  for (const i of (r.s === 200 && acharLista(r.j, 'items')) || []) {
    if (i && ids.has(String(i.id))) nomes[i.id] = { nome: String(i.name), rap: Number(i.rap) || 0 };
  }
  return nomes;
}

// Entra tudo o que o Rolimon's lista. O Roblox lista itens "fantasma" que a conta não tem mais:
// cópia que só ele lista entra apenas se estiver em hold.
async function lerInventario() {
  const copias = await lerRolimons();
  const vistos = {};
  const lidas = new Set();
  const conta = { t: Date.now(), roblox: 0, rolimons: copias.size, fantasmas: 0, hold: 0, soRolimons: 0 };
  let cursor = '';
  let n = 0;
  do {
    if (n) await esperar(500);
    const r = await pedir('https://inventory.roblox.com/v1/users/' + st.user.id + '/assets/collectibles?limit=100&sortOrder=Asc' +
      (cursor ? '&cursor=' + encodeURIComponent(cursor) : ''));
    if (r.s === 403) throw new Error('Seu inventário não está público no Roblox');
    if (r.s !== 200 || !r.j || !Array.isArray(r.j.data)) throw new Error('O Roblox não respondeu (' + r.s + ')');
    for (const i of r.j.data) {
      const copia = String(i.userAssetId);
      if (lidas.has(copia)) continue;
      lidas.add(copia);
      const hold = !!i.isOnHold;
      if (!copias.has(copia) && !hold) {
        conta.fantasmas++;
        continue;
      }
      if (hold) conta.hold++;
      // Com mais de uma cópia do item, basta uma livre para ele não ser "em hold".
      const antes = vistos[i.assetId];
      vistos[i.assetId] = { id: String(i.assetId), nome: String(i.name), rap: Number(i.recentAveragePrice) || 0, hold: hold && (!antes || antes.hold) };
    }
    cursor = r.j.nextPageCursor;
    n++;
  } while (cursor && n < 10);
  conta.roblox = lidas.size;
  const soRolimons = Array.from(copias.keys()).filter((c) => !lidas.has(c)).map((c) => copias.get(c));
  conta.soRolimons = soRolimons.length;
  const semNome = new Set(soRolimons.filter((id) => !vistos[id]));
  const nomes = semNome.size ? await lerNomes(semNome) : {};
  for (const id of soRolimons) {
    if (vistos[id]) vistos[id].hold = false; // esta cópia não está em hold no Roblox
    else vistos[id] = Object.assign({ id, nome: 'Item ' + id, rap: 0, hold: false }, nomes[id]);
  }
  INV = { itens: Object.keys(vistos).map((k) => vistos[k]).sort((a, b) => b.rap - a.rap) };
  st.res.inv = conta;
  // Anúncio guardado com item que não passa na regra é descartado.
  if (st.anuncio && !st.anuncio.itens.every((a) => vistos[a.id])) delete st.anuncio;
  salvar();
}

// ----- Teste 1 -----
function acharLista(j, nome) {
  if (Array.isArray(j)) return j;
  if (!j || typeof j !== 'object') return null;
  if (Array.isArray(j[nome])) return j[nome];
  const k = Object.keys(j).find((x) => Array.isArray(j[x]));
  if (k) return j[k];
  // Catálogo em forma de { id: item }
  const v = j[nome] && typeof j[nome] === 'object' ? j[nome] : null;
  return v ? Object.keys(v).map((x) => v[x]) : null;
}

async function testeLer() {
  const pausa = verPausa('ler');
  if (pausa) return pausa;
  if (!st.user) return 'Primeiro salve seu usuário do Roblox.';
  const item = INV && INV.itens.length ? INV.itens[0].id : ITEM_PADRAO;
  const anuncio = ['id', 'offering', 'looking_for', 'created_at'];
  const pedidos = [
    ['Itens', '/api/public/items', 'items', ['id', 'name', 'rap', 'value', 'bestPrice', 'demand']],
    ['Anúncios', '/api/ads', 'ads', anuncio],
    ['Meus anúncios', '/web/player-ads/' + st.user.id, 'ads', anuncio],
    ['Vendas', '/web/item-sales/' + item + '?limit=1', 'sales', ['price']],
  ];
  const linhas = [];
  st.res.ler = { t: Date.now(), linhas };
  let aviso = 'Leitura terminada';
  for (let k = 0; k < pedidos.length; k++) {
    const [nome, caminho, lista, campos] = pedidos[k];
    if (k) await esperar(1000);
    const r = await pedir(SITE + caminho);
    const l = { nome, s: r.s, ms: r.ms, kb: r.kb, ok: false };
    linhas.push(l);
    if (r.s === 200 && r.j) {
      const itens = acharLista(r.j, lista);
      l.topo = Array.isArray(r.j) ? 'lista' : nomesCampos(Object.keys(r.j));
      l.n = itens ? itens.length : null;
      if (itens && itens.length && itens[0] && typeof itens[0] === 'object') {
        const tem = Object.keys(itens[0]);
        l.campos = nomesCampos(tem);
        l.faltou = campos.filter((c) => tem.indexOf(c) < 0).join(', ');
        l.ok = !l.faltou;
        l.obs = l.ok ? 'OK' : 'faltou ' + l.faltou;
      } else {
        l.obs = itens ? 'respondeu, mas veio vazio' : 'formato diferente';
      }
    } else {
      l.obs = r.s === 200 ? 'não veio em dados' : r.s ? 'o site recusou (' + r.s + ')' : 'sem resposta';
    }
    salvar();
    if (r.s === 401 || r.s === 403 || r.s === 429) {
      aviso = pausar('ler', 'erro ' + r.s, r.depois);
      break;
    }
  }
  salvar();
  return aviso;
}

// ----- Código que roda dentro da página do site -----
// Tudo aqui vai como texto para a página; nada de fora é usado. O CSRF nasce e morre aqui dentro.
function naPagina(P, fim) {
  if (location.protocol !== 'https:' || location.hostname !== 'routility.io') {
    fim(JSON.stringify({ fora: true }));
    return;
  }
  var base = 'https://routility.io/api';
  function obj(x) { return x && typeof x === 'object' ? x : {}; }
  function chamar(metodo, caminho, corpo, csrf) {
    var ini = Date.now();
    var corte = new AbortController();
    var relogio = setTimeout(function () { corte.abort(); }, 20000);
    var h = { Accept: 'application/json' };
    if (corpo) h['Content-Type'] = 'application/json';
    if (csrf) h['X-CSRF-Token'] = csrf;
    return fetch(base + caminho, {
      method: metodo, credentials: 'include', headers: h, cache: 'no-store', signal: corte.signal,
      body: corpo ? JSON.stringify(corpo) : undefined
    }).then(function (r) {
      return r.text().then(function (t) {
        var j = null;
        var json = true;
        try { j = JSON.parse(t); } catch (e) { json = false; }
        return { s: r.status, j: j, json: json, ms: Date.now() - ini, depois: r.headers.get('retry-after'), cab: r.headers.get('x-csrf-token') };
      });
    }).catch(function () {
      return { s: 0, j: null, json: false, ms: Date.now() - ini };
    }).then(function (r) {
      clearTimeout(relogio);
      return r;
    });
  }
  function basico(r) {
    var j = obj(r.j);
    var d = j.detail;
    var msg = '';
    if (Array.isArray(d)) msg = d.map(function (x) { return [].concat(obj(x).loc || []).join('.') + ' ' + (obj(x).msg || ''); }).join('; ');
    else if (typeof d === 'string') msg = d;
    else msg = obj(d).message || j.message || (typeof j.error === 'string' ? j.error : '');
    return {
      s: r.s, ms: r.ms, depois: r.depois, codigo: String(j.code || obj(d).code || ''), msg: String(msg || '').slice(0, 200),
      desafio: /just a moment|attention required/i.test(document.title) || (!r.json && (r.s === 403 || r.s === 503)),
      visivel: document.visibilityState
    };
  }
  function responder(x) { fim(JSON.stringify(x)); }

  if (P.acao === 'aviso') {
    var d = document.createElement('div');
    d.textContent = P.texto;
    d.style.cssText = 'position:fixed;left:12px;right:12px;bottom:40px;z-index:2147483647;padding:18px;border-radius:18px;background:#000;color:#7ee0ae;border:2px solid #7ee0ae;font:700 18px -apple-system,sans-serif;text-align:center';
    document.body.appendChild(d);
    responder({ ok: true });
    return;
  }
  if (P.acao === 'eu') {
    chamar('GET', '/auth/me').then(function (r) {
      var x = basico(r);
      var j = obj(r.j);
      var temUser = Object.prototype.hasOwnProperty.call(j, 'user');
      x.conectado = null;
      if (r.s === 401 || (r.s === 403 && r.json)) x.conectado = false;
      else if (r.s === 200 && r.json) {
        x.conectado = !!r.j && typeof r.j === 'object' && Object.keys(j).length > 0 && !(temUser && !j.user) &&
          j.authenticated !== false && j.logged_in !== false;
      }
      // Só responde se é a mesma conta; os dados da conta não saem da página.
      var dentro = [j, obj(j.user)];
      x.mesma = dentro.some(function (o) {
        return Object.keys(o).some(function (k) { return String(o[k]) === P.uid; });
      });
      responder(x);
    });
    return;
  }
  if (P.acao === 'situacao') {
    chamar('GET', '/ads/mine').then(function (r) {
      var x = basico(r);
      var j = obj(r.j);
      var ads = Array.isArray(j.ads) ? j.ads : null;
      x.valida = r.s === 200 && ('next_post_at' in j || typeof j.posted_24h === 'number');
      x.livre = j.next_post_at === undefined ? null : j.next_post_at;
      x.feitos = typeof j.posted_24h === 'number' ? j.posted_24h : null;
      x.limite = typeof j.daily_limit === 'number' ? j.daily_limit : null;
      x.ids = ads ? ads.map(function (a) { return String(obj(a).id); }) : null;
      x.campos = Object.keys(j);
      x.camposAd = ads && ads.length ? Object.keys(obj(ads[0])) : [];
      responder(x);
    });
    return;
  }
  if (P.acao === 'postar') {
    chamar('POST', '/ads/', P.corpo).then(function (r) {
      var x = basico(r);
      if (r.s !== 403 || x.codigo !== 'csrf') {
        x.csrf = 'não pediu';
        responder(x);
        return;
      }
      // O primeiro envio foi recusado antes de valer: repete uma única vez com o código do site.
      chamar('GET', '/auth/csrf').then(function (c) {
        var j = obj(c.j);
        var codigo = typeof c.j === 'string' ? c.j : j.csrf_token || j.csrfToken || j.csrf || j.token || c.cab;
        if (typeof codigo !== 'string' || !codigo) {
          x.csrf = 'pediu e não achei o código (' + c.s + ')';
          responder(x);
          return;
        }
        chamar('POST', '/ads/', P.corpo, codigo).then(function (r2) {
          var y = basico(r2);
          y.csrf = 'pediu, repetido 1 vez';
          responder(y);
        });
      });
    });
    return;
  }
  responder({ s: 0 });
}

// Página presa ao site: qualquer navegação para outro endereço é recusada.
function novaPagina() {
  const wv = new WebView();
  wv.shouldAllowRequest = (req) => {
    const url = String((req && req.url) || '');
    if (/^about:/.test(url)) return true;
    const m = /^https:\/\/([^\/?#]+)/i.exec(url);
    const host = m ? m[1].toLowerCase() : '';
    return host === HOST || host === 'challenges.cloudflare.com'; // o segundo é só o quadro de verificação do próprio site
  };
  return wv;
}
async function abrirPagina(wv) {
  const r = await Promise.race([
    Promise.resolve(wv.loadURL(SITE + '/trade-ads')).then(() => 'ok', () => 'erro'),
    esperar(25000).then(() => 'demorou'),
  ]);
  if (r === 'erro') throw new Error('O site não abriu');
}
async function chamarPagina(wv, P, segundos) {
  const js = '(' + naPagina.toString() + ')(' + serializar(P) + ', function (t) { completion(t); }); 0;';
  let falha = '';
  const t = await Promise.race([
    Promise.resolve(wv.evaluateJavaScript(js, true)).catch((e) => { falha = limpar((e && e.message) || e); return null; }),
    esperar((segundos || 30) * 1000),
  ]);
  if (falha) anotarErro('página ' + P.acao, falha);
  let r = null;
  try {
    r = JSON.parse(t);
  } catch (e) {
    r = null;
  }
  return r || { s: 0 };
}

// Texto do problema, ou '' se a resposta serve.
function barrado(r) {
  if (r.fora) return 'O site levou para outra página. Parei.';
  if (r.desafio) return pausar('conta', 'verificação do site', r.depois);
  if (r.s === 429) return pausar('conta', 'muitos pedidos', r.depois);
  return '';
}

async function verConta(wv) {
  const eu = await chamarPagina(wv, { acao: 'eu', uid: st.user ? st.user.id : '-' });
  st.res.conta = { t: Date.now(), s: eu.s, conectado: eu.conectado === undefined ? null : eu.conectado, mesma: !!eu.mesma, exec: EXECUCAO };
  if (eu.conectado && st.entrouExec && st.entrouExec !== EXECUCAO) st.res.reabriu = Date.now();
  salvar();
  const b = barrado(eu);
  if (b) return b;
  if (eu.conectado) return '';
  return eu.conectado === false ? 'Você não está conectado. Faça o teste 2.' : 'O site não disse se você está conectado.';
}

async function verSituacao(wv) {
  const r = await chamarPagina(wv, { acao: 'situacao' });
  const x = {
    t: Date.now(), s: r.s, feitos: r.feitos, limite: r.limite, livre: msDe(r.livre), semLivre: r.livre === null || r.livre === undefined,
    n: r.ids ? r.ids.length : null, campos: nomesCampos(r.campos), camposAd: nomesCampos(r.camposAd), msg: limpar((r.codigo || '') + ' ' + (r.msg || '')),
  };
  if (r.s !== undefined) st.res.situacao = x;
  salvar();
  let erro = barrado(r);
  if (!erro && r.s === 403) erro = pausar('conta', 'erro 403', r.depois);
  if (!erro && r.s === 401) erro = 'O site pediu para entrar de novo. Faça o teste 2.';
  if (!erro && !r.valida) erro = 'Não consegui ler sua situação (' + (r.s || 'sem resposta') + ').';
  return { erro, x, ids: r.ids || [] };
}

// ----- Teste 2 -----
// A página de login é livre: nenhum código entra nela e nada dela é observado.
let sitePendente = false;
async function abrirSite() {
  const wv = new WebView();
  await Promise.race([Promise.resolve(wv.loadURL(SITE + '/')).catch(() => null), esperar(20000)]);
  await wv.present(true);
}
async function testeEntrar() {
  sitePendente = true;
  await abrirSite();
  sitePendente = false;
  return conferirConta(true);
}
async function conferirConta(entrouAgora) {
  const pausa = verPausa('conta');
  if (pausa) return pausa;
  const wv = novaPagina();
  await abrirPagina(wv);
  const erro = await verConta(wv);
  if (!erro && entrouAgora) {
    st.entrouExec = EXECUCAO;
    delete st.res.reabriu;
    salvar();
  }
  return erro || 'Conectado';
}

// ----- Teste 3 -----
async function testeSituacao() {
  const pausa = verPausa('conta');
  if (pausa) return pausa;
  const wv = novaPagina();
  await abrirPagina(wv);
  const erro = await verConta(wv);
  if (erro) return erro;
  const r = await verSituacao(wv);
  return r.erro || 'Situação lida';
}

// ----- Testes 4 e 5: um único anúncio por toque -----
function guardarAnuncio(p) {
  const ids = String(p.ids || '').split(',').filter((x, i, l) => x && l.indexOf(x) === i);
  const tags = String(p.tags || '').split(',').filter((x, i, l) => TAGS.indexOf(x) >= 0 && l.indexOf(x) === i);
  const itens = ids.map((id) => INV && INV.itens.find((i) => i.id === id)).filter(Boolean);
  if (!itens.length || itens.length > 4 || itens.length !== ids.length || !tags.length || tags.length > 4) return false;
  st.anuncio = { itens: itens.map((i) => ({ id: i.id, nome: i.nome })), tags };
  salvar();
  return true;
}

async function publicar(teste) {
  if (!st.anuncio) return 'Primeiro monte o anúncio no teste 4.';
  const pausa = verPausa('conta');
  if (pausa) return pausa;
  if (!INV) await lerInventario(); // confere o anúncio guardado antes de publicar
  const ad = st.anuncio;
  if (!ad) return 'O anúncio guardado tinha item que você não tem. Monte outro no teste 4.';
  if (st.enviando && Date.now() - st.enviando < 15 * MIN) {
    return 'O último envio ficou sem resposta. Veja no site antes; aqui libera às ' + hora(st.enviando + 15 * MIN) + '.';
  }
  const visivel = teste === 4;
  const wv = novaPagina();
  await abrirPagina(wv);
  if (visivel) {
    // Só termina quando ele fecha a página: não esperar aqui.
    Promise.resolve(wv.present(true)).catch((e) => anotarErro('mostrar página', e));
    await esperar(1500);
  }
  const texto = await enviar(wv, ad, teste);
  if (visivel) await chamarPagina(wv, { acao: 'aviso', texto: texto + ' Pode fechar esta página.' }, 5);
  return texto;
}

async function enviar(wv, ad, teste) {
  let erro = await verConta(wv);
  if (erro) return erro;
  const antes = await verSituacao(wv);
  if (antes.erro) return antes.erro;
  const a = antes.x;
  if (a.livre && a.livre > Date.now()) return 'Ainda não liberou. Tente depois das ' + hora(a.livre + MIN) + '.';
  if (a.limite !== null && a.feitos !== null && a.feitos >= a.limite) return 'Você já chegou ao limite de hoje.';

  const emHold = ad.itens.filter((a) => INV.itens.some((i) => i.id === a.id && i.hold)).length;
  const reg = { t: Date.now(), teste, itens: ad.itens.length, hold: emHold, tags: ad.tags.join(', '), antes: a.feitos };
  st.posts.push(reg);
  st.posts = st.posts.slice(-4);
  delete st.votos[teste];
  st.enviando = Date.now(); // se o app fechar no meio, não envia outro logo em seguida
  salvar();

  const r = await chamarPagina(wv, {
    acao: 'postar',
    corpo: {
      offering: ad.itens.map((i) => ({ asset_id: i.id })),
      looking_for: ad.tags.map((t) => ({ type: 'tag', tag: t })),
      note: '',
      show_as: 'roblox',
    },
  }, 70);
  Object.assign(reg, { s: r.s || 0, ms: r.ms || 0, csrf: r.csrf || '?', visivel: r.visivel || '?', msg: limpar((r.codigo || '') + ' ' + (r.msg || '')) });
  const recusado = r.s >= 300 && r.s < 500;
  if (recusado || r.fora) {
    delete st.enviando;
    salvar();
    erro = barrado(r);
    if (!erro && r.s === 403) erro = pausar('conta', 'erro 403', r.depois);
    return erro || 'O site recusou (' + r.s + ')' + (reg.msg.trim() ? ': ' + reg.msg.trim() : '') + '.';
  }
  salvar();

  await esperar(2500);
  const dep = await verSituacao(wv);
  if (!dep.erro) {
    reg.depois = dep.x.feitos;
    reg.apareceu = dep.ids.some((id) => antes.ids.indexOf(id) < 0) || (a.feitos !== null && dep.x.feitos !== null && dep.x.feitos > a.feitos);
  }
  const aceito = r.s >= 200 && r.s < 300;
  if (aceito || reg.apareceu) delete st.enviando;
  salvar();
  if (reg.apareceu) return 'Anúncio publicado!';
  if (aceito) return 'O site aceitou, mas não achei o anúncio na sua lista.';
  return 'Não sei se publicou. Veja no site. Não enviei de novo.';
}

// ----- Relatório -----
function textoRelatorio() {
  const R = st.res;
  const voto = (n) => (st.votos[n] === 'sim' ? 'funcionou' : st.votos[n] === 'nao' ? 'não funcionou' : 'sem resposta');
  const num = (v) => (v === null || v === undefined ? '?' : v);
  const L = ['TESTE ROUTILITY (' + VERSAO + ')', diaHora(Date.now()) + ', iOS ' + Device.systemVersion(), ''];

  L.push('1. LER SEM ENTRAR' + (R.ler ? ' (' + diaHora(R.ler.t) + ')' : ': não feito'));
  for (const l of (R.ler ? R.ler.linhas : [])) {
    L.push('- ' + l.nome + ': ' + l.s + ', ' + l.kb + ' KB, ' + l.ms + ' ms, ' + num(l.n) + ' na lista, ' + l.obs);
    if (l.topo) L.push('  topo: ' + l.topo);
    if (l.campos) L.push('  campos: ' + l.campos);
  }

  const c = R.conta;
  L.push('', '2. ENTRAR' + (c ? ' (' + diaHora(c.t) + ')' : ': não feito'));
  if (c) {
    L.push('- conectado: ' + (c.conectado ? 'sim' : c.conectado === false ? 'não' : 'não sei') + ', resposta ' + c.s + ', mesma conta: ' + (c.mesma ? 'sim' : 'não confirmado'));
    L.push('- conectado ao reabrir o script: ' + (R.reabriu ? 'sim, ' + diaHora(R.reabriu) : 'não visto'));
  }
  L.push('- continuou conectado (voto): ' + voto(2));

  const s = R.situacao;
  L.push('', '3. SITUAÇÃO' + (s ? ' (' + diaHora(s.t) + ')' : ': não feito'));
  if (s) {
    L.push('- resposta ' + s.s + ', hoje ' + num(s.feitos) + ' de ' + num(s.limite) + ', libera: ' + (s.livre ? diaHora(s.livre) : s.semLivre ? 'sem espera' : '?') + ', anúncios na lista: ' + num(s.n));
    if (s.campos) L.push('  campos: ' + s.campos);
    if (s.camposAd) L.push('  campos do anúncio: ' + s.camposAd);
    if (s.msg && s.msg.trim()) L.push('  mensagem: ' + s.msg.trim());
  }
  L.push('- bate com o site (voto): ' + voto(3));

  const v = R.inv;
  L.push('', 'ITENS' + (v ? ' (' + diaHora(v.t) + ')' : ': não lidos'));
  if (v) {
    L.push("- Roblox listou " + v.roblox + ", Rolimon's listou " + v.rolimons + ', fantasmas fora: ' + v.fantasmas +
      ", só no Rolimon's (entraram): " + v.soRolimons + ', em hold: ' + v.hold);
  }

  for (const n of [4, 5]) {
    const posts = st.posts.filter((p) => p.teste === n);
    L.push('', n + (n === 4 ? '. PUBLICAR PELO APP' : '. PUBLICAR SEM A PÁGINA') + (posts.length ? '' : ': não enviado'));
    for (const p of posts) {
      L.push('- ' + diaHora(p.t) + ': resposta ' + num(p.s) + ', ' + num(p.ms) + ' ms, ' + p.itens + ' itens (' + num(p.hold) + ' em hold), tags ' + p.tags);
      L.push('  código do site: ' + num(p.csrf) + ', página: ' + num(p.visivel) + ', hoje ' + num(p.antes) + ' > ' + num(p.depois) +
        ', apareceu: ' + (p.apareceu ? 'sim' : p.apareceu === false ? 'não' : 'não sei'));
      if (p.msg && p.msg.trim()) L.push('  mensagem: ' + p.msg.trim());
    }
    if (st.res['fim' + n]) L.push('- último aviso: ' + st.res['fim' + n]);
    L.push('- apareceu no site (voto): ' + voto(n));
  }

  for (const g of Object.keys(st.pausas)) L.push('', 'PAUSA ' + g + ': ' + st.pausas[g].motivo + ', até ' + diaHora(st.pausas[g].ate));
  if (st.erros.length) L.push('', 'ERROS', ...st.erros.map((x) => '- ' + x));
  return L.join('\n');
}

// ----- Tela -----
function montarEstado(aviso, ir) {
  const R = st.res;
  const s = R.situacao;
  const c = R.conta;
  return {
    aviso: aviso || '', ir: ir || '', andando, user: st.user ? st.user.nome : '', votos: st.votos, tags: TAGS,
    ler: R.ler ? R.ler.linhas.map((l) => ({ t: l.nome + ': ' + l.obs, ok: l.ok })) : [],
    conta: c ? { t: c.conectado ? (R.reabriu ? 'Conectado, mesmo depois de reabrir' : 'Conectado') : 'Não conectado', ok: !!c.conectado } : null,
    situacao: s && s.s === 200 ? [
      'Hoje: ' + (s.feitos === null || s.feitos === undefined ? '?' : s.feitos) + ' de ' + (s.limite === null || s.limite === undefined ? '?' : s.limite),
      s.livre && s.livre > Date.now() ? 'Libera às ' + hora(s.livre) : 'Já pode publicar',
    ] : [],
    fim4: R.fim4 || '', fim5: R.fim5 || '', anuncio: st.anuncio || null, inv: INV,
  };
}

const ACOES = {
  usuario: async (p) => {
    const nome = String(p.nome || '').trim();
    if (!/^[A-Za-z0-9_]{3,20}$/.test(nome)) return 'Confira o usuário e tente de novo.';
    st.user = await buscarUsuario(nome);
    INV = null;
    delete st.res.inv;
    delete st.anuncio;
    salvar();
    return 'Usuário salvo';
  },
  ler: () => testeLer(),
  entrar: () => testeEntrar(),
  conferir: () => conferirConta(false),
  situacao: () => testeSituacao(),
  montar: async () => {
    if (!st.user) return 'Primeiro salve seu usuário do Roblox.';
    if (!INV) await lerInventario();
    return { ir: 'montar' };
  },
  publicar4: async (p) => (guardarAnuncio(p) ? guardarFim(4) : 'Escolha de 1 a 4 itens e de 1 a 4 tags.'),
  publicar5: () => guardarFim(5),
};
async function guardarFim(n) {
  let texto;
  try {
    texto = await publicar(n);
  } catch (e) {
    texto = 'Não deu: ' + limpar((e && e.message) || e);
  }
  st.res['fim' + n] = diaHora(Date.now()) + ' ' + texto;
  salvar();
  return texto;
}

function lerPedido(url) {
  const partes = url.slice(PONTE.length).split('?');
  const r = { acao: partes[0] };
  for (const par of (partes[1] || '').split('&')) {
    const k = par.indexOf('=');
    if (k > 0) r[par.slice(0, k)] = decodeURIComponent(par.slice(k + 1));
  }
  return r;
}

async function abrirTela(aviso) {
  const wv = new WebView();
  let aberta = false;
  let ultimo = '';
  async function mostrar(texto, ir) {
    if (!aberta) return;
    const js = 'window.receber ? window.receber(' + serializar(montarEstado(texto, ir)) + ') : 0';
    await Promise.race([Promise.resolve(wv.evaluateJavaScript(js, false)).catch(() => null), esperar(2000)]);
  }
  async function atender(p) {
    if (p.acao === 'erro') return anotarErro('tela', p.msg);
    if (p.acao === 'copiar') {
      Pasteboard.copyString(textoRelatorio());
      return mostrar('Relatório copiado. Cole na conversa.');
    }
    if (p.acao === 'voto') {
      if (/^[2-5]$/.test(p.id) && /^(sim|nao)$/.test(p.r)) {
        if (st.votos[p.id] === p.r) delete st.votos[p.id];
        else st.votos[p.id] = p.r;
        salvar();
      }
      return mostrar();
    }
    if (andando || !Object.prototype.hasOwnProperty.call(ACOES, p.acao)) return null; // um teste por vez
    andando = p.acao;
    let r;
    try {
      mostrar('', /^publicar/.test(p.acao) ? 'inicio' : '');
      r = await ACOES[p.acao](p);
    } catch (e) {
      anotarErro(p.acao, e);
      r = 'Não deu: ' + limpar((e && e.message) || e);
    }
    andando = '';
    return r && r.ir ? mostrar('', r.ir) : mostrar(r);
  }
  wv.shouldAllowRequest = (req) => {
    const url = String((req && req.url) || '');
    if (url.indexOf(PONTE) !== 0) return true;
    const p = lerPedido(url);
    if (p.t === ultimo) return false; // o mesmo toque duas vezes
    ultimo = p.t;
    Promise.resolve(atender(p)).catch((e) => anotarErro('tela', e));
    return false;
  };
  await Promise.race([Promise.resolve(wv.loadHTML(html(montarEstado(aviso)))).catch((e) => anotarErro('abrir tela', e)), esperar(4000)]);
  const tela = wv.present(true);
  aberta = true;
  await tela;
  aberta = false;
}

const CSS = `
:root{color-scheme:dark}
*{box-sizing:border-box;-webkit-tap-highlight-color:transparent}
html,body{margin:0;background:#000}
body{padding:max(20px,env(safe-area-inset-top)) 14px calc(40px + env(safe-area-inset-bottom));color:#f5f5f7;font:500 16px/1.4 -apple-system,system-ui,sans-serif;-webkit-text-size-adjust:100%}
main{display:flex;flex-direction:column;gap:12px;max-width:560px;margin:0 auto}
h1{margin:4px 4px 6px;font-size:30px;line-height:1.1}
h2{margin:0;font-size:19px;line-height:1.2}
p{margin:0}
section{display:flex;flex-direction:column;gap:10px;padding:16px;border:1px solid #2e2e34;border-radius:20px;background:#0e0e10}
.cinza{color:#a0a0a8;font-size:15px}
.ok{color:#7ee0ae;font-weight:700}
.ruim{color:#ff8fa3;font-weight:700}
.dupla{display:flex;gap:8px}
.dupla button{flex:1}
button{min-height:48px;padding:8px 14px;border:0;border-radius:14px;background:#26262b;color:#f5f5f7;font:inherit;font-weight:700;touch-action:manipulation}
button.cor{background:#7ee0ae;color:#000}
button.on{background:#f5f5f7;color:#000}
button:disabled{opacity:.4}
input{width:100%;min-height:48px;padding:8px 14px;border:1px solid #2e2e34;border-radius:14px;background:#000;color:#f5f5f7;font:inherit}
.item{display:flex;justify-content:space-between;gap:10px;width:100%;text-align:left}
.tags{display:flex;flex-wrap:wrap;gap:8px}
#toast{position:fixed;left:14px;right:14px;bottom:calc(20px + env(safe-area-inset-bottom));padding:16px;border-radius:16px;background:#f5f5f7;color:#000;font-weight:700;text-align:center;visibility:hidden}
#toast.on{visibility:visible}
`;

// Roda dentro da tela do teste (também vai como texto).
function pagina(PONTE, S) {
  var tela = 'inicio';
  var dou = [];
  var tags = [];
  var digitado = null; // usuário em digitação
  var seq = 0;
  var tempo = null;
  var corpo = document.getElementById('corpo');
  var toast = document.getElementById('toast');
  function e(s) {
    return String(s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; });
  }
  function pedir(acao, dados) {
    var q = 't=' + Date.now() + '-' + (++seq);
    for (var k in dados || {}) q += '&' + k + '=' + encodeURIComponent(dados[k]);
    var f = document.createElement('iframe');
    f.style.display = 'none';
    f.src = PONTE + acao + '?' + q;
    document.body.appendChild(f);
    setTimeout(function () { f.remove(); }, 3000);
  }
  function botao(acao, texto, classe, extra) {
    var preso = S.andando && acao !== 'copiar' && acao !== 'voto';
    return '<button type="button" data-a="' + acao + '" class="' + (classe || '') + '"' + (preso ? ' disabled' : '') + (extra || '') + '>' +
      (S.andando === acao ? 'Espere…' : e(texto)) + '</button>';
  }
  function linha(x) {
    return '<p class="' + (x.ok ? 'ok' : 'ruim') + '">' + e(x.t) + '</p>';
  }
  function cartao(titulo, faz, dentro) {
    return '<section><h2>' + titulo + '</h2><p class="cinza">' + faz + '</p>' + dentro + '</section>';
  }
  function voto(n, pergunta) {
    var v = S.votos[n];
    return '<p>' + pergunta + '</p><div class="dupla">' +
      botao('voto', 'Funcionou', v === 'sim' ? 'on' : '', ' data-id="' + n + '" data-r="sim" aria-pressed="' + (v === 'sim') + '"') +
      botao('voto', 'Não funcionou', v === 'nao' ? 'on' : '', ' data-id="' + n + '" data-r="nao" aria-pressed="' + (v === 'nao') + '"') + '</div>';
  }
  function nomes(l) {
    return l.map(function (i) { return e(i.nome); }).join(', ');
  }
  function fim(t) {
    return t ? '<p class="' + (t.indexOf('publicado!') >= 0 ? 'ok' : 'ruim') + '">' + e(t) + '</p>' : '';
  }

  function inicio() {
    var h = '<h1>Teste RoUtility</h1>';
    h += cartao('Seu usuário do Roblox', S.user ? 'Salvo: ' + e(S.user) : 'Digite e toque em Salvar. Só o nome, nunca a senha.',
      '<input id="nome" aria-label="Usuário do Roblox" placeholder="Usuário" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" value="' +
      e(digitado === null ? S.user : digitado) + '">' + botao('usuario', 'Salvar', S.user ? '' : 'cor'));
    h += cartao('1. Ler sem entrar', 'Toque em Testar e espere. Devem aparecer 4 linhas com OK.',
      S.ler.map(linha).join('') + botao('ler', 'Testar', 'cor'));
    h += cartao('2. Entrar no site', 'Toque em Entrar, faça o login no site e depois feche a página. Deve aparecer Conectado.',
      (S.conta ? linha(S.conta) : '') + botao('entrar', 'Entrar', 'cor') +
      '<p class="cinza">Agora feche o Scriptable por completo, abra este teste de novo e toque em Conferir.</p>' +
      botao('conferir', 'Conferir') + voto(2, 'Continuou conectado?'));
    h += cartao('3. Minha situação', 'Toque em Ver. Devem aparecer os anúncios de hoje, o limite e quando libera.',
      S.situacao.map(function (t) { return '<p class="ok">' + e(t) + '</p>'; }).join('') + botao('situacao', 'Ver', 'cor') + voto(3, 'Bate com o site?'));
    h += cartao('4. Publicar pelo app', 'Monte o anúncio e confirme. O site abre, publica e avisa quando pode fechar.',
      fim(S.fim4) + botao('montar', S.andando === 'publicar4' ? 'Publicando…' : 'Montar anúncio', 'cor') + voto(4, 'O anúncio apareceu no site, em My Ads?'));
    h += cartao('5. Publicar com um toque', 'Espere o site liberar e toque uma vez. Publica na hora o mesmo anúncio do teste 4, sem abrir o site.',
      (S.anuncio ? '<p>Dá: ' + nomes(S.anuncio.itens) + '<br>Quer: ' + e(S.anuncio.tags.join(', ')) + '</p>' : '<p class="cinza">Faça o teste 4 primeiro.</p>') +
      fim(S.fim5) + (S.anuncio ? botao('publicar5', 'Publicar agora', 'cor') : '') + voto(5, 'O anúncio apareceu no site, em My Ads?'));
    h += cartao('Terminou?', 'Toque e cole na conversa com o Claude.', botao('copiar', 'Copiar relatório', 'cor'));
    return h;
  }
  function montar() {
    var h = '<h1>Montar anúncio</h1>' + botao('voltar', 'Voltar');
    h += '<section><h2>O que você quer (' + tags.length + ' de 4)</h2><div class="tags">' + S.tags.map(function (t) {
      return botao('tag', t, tags.indexOf(t) >= 0 ? 'on' : '', ' data-id="' + t + '" aria-pressed="' + (tags.indexOf(t) >= 0) + '"');
    }).join('') + '</div></section>';
    h += '<section><h2>O que você dá (' + dou.length + ' de 4)</h2>' +
      (S.inv.itens.length ? '' : '<p>Nenhum item para mostrar.</p>') +
      S.inv.itens.map(function (i) {
        var on = dou.indexOf(i.id) >= 0;
        return '<button type="button" class="item' + (on ? ' on' : '') + '" data-a="item" data-id="' + e(i.id) + '" aria-pressed="' + on + '"><span>' + e(i.nome) + (i.hold ? ' · em hold' : '') +
          '</span><span>' + String(i.rap).replace(/\B(?=(\d{3})+(?!\d))/g, '.') + '</span></button>';
      }).join('') + '</section>';
    return h + (dou.length && tags.length ? botao('revisar', 'Ver anúncio', 'cor') : '<p class="cinza">Escolha pelo menos 1 item e 1 tag.</p>');
  }
  function revisar() {
    var l = S.inv.itens.filter(function (i) { return dou.indexOf(i.id) >= 0; });
    return '<h1>Publicar?</h1><section><h2>Você dá</h2><p>' + nomes(l) + '</p><h2>Você quer</h2><p>' + e(tags.join(', ')) + '</p></section>' +
      '<p class="cinza">É um anúncio de verdade, na sua conta do RoUtility.</p>' +
      botao('publicar4', 'Publicar 1 anúncio', 'cor') + botao('voltarMontar', 'Voltar');
  }
  function desenhar() {
    if (tela !== 'inicio' && !S.inv) tela = 'inicio';
    corpo.innerHTML = tela === 'montar' ? montar() : tela === 'revisar' ? revisar() : inicio();
  }
  function ir(t) {
    tela = t;
    desenhar();
    window.scrollTo(0, 0);
  }
  function avisar(t) {
    toast.textContent = t;
    toast.className = 'on';
    clearTimeout(tempo);
    tempo = setTimeout(function () { toast.className = ''; }, 5000);
  }
  function trocar(l, x) {
    var k = l.indexOf(x);
    if (k >= 0) l.splice(k, 1);
    else if (l.length < 4) l.push(x);
    else avisar('No máximo 4.');
  }
  window.receber = function (novo) {
    S = novo;
    if (S.ir && S.ir !== tela) ir(S.ir);
    else desenhar();
    if (S.aviso) avisar(S.aviso);
    return 1;
  };
  window.onerror = function (m) { pedir('erro', { msg: String(m).slice(0, 150) }); };
  corpo.addEventListener('input', function (ev) {
    if (ev.target.id === 'nome') digitado = ev.target.value;
  });
  corpo.addEventListener('click', function (ev) {
    var b = ev.target.closest('button[data-a]');
    if (!b || b.disabled) return;
    var a = b.getAttribute('data-a');
    var id = b.getAttribute('data-id');
    if (a === 'tag') { trocar(tags, id); desenhar(); return; }
    if (a === 'item') { trocar(dou, id); desenhar(); return; }
    if (a === 'voltar') { ir('inicio'); return; }
    if (a === 'voltarMontar') { ir('montar'); return; }
    if (a === 'revisar') { ir('revisar'); return; }
    if (a === 'voto') { pedir('voto', { id: id, r: b.getAttribute('data-r') }); return; }
    if (a === 'copiar') { pedir('copiar'); return; }
    var dados = {};
    if (a === 'usuario') {
      dados.nome = document.getElementById('nome').value;
      digitado = null;
      dou = [];
    }
    if (a === 'publicar4') dados = { ids: dou.join(','), tags: tags.join(',') };
    b.disabled = true; // toque duplo não envia de novo
    pedir(a, dados);
  });
  desenhar();
  if (S.aviso) avisar(S.aviso);
}

function html(estado) {
  return '<!doctype html><html lang="pt-BR"><head><meta charset="utf-8">' +
    '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"><title>Teste RoUtility</title><style>' + CSS + '</style></head><body>' +
    '<main id="corpo"></main><div id="toast" role="status" aria-live="polite"></div>' +
    '<script>(' + pagina.toString() + ')(' + serializar(PONTE) + ',' + serializar(estado) + ');</script></body></html>';
}

async function principal() {
  if (config.runsInWidget) return; // a rodada 1 é só com o app aberto
  let aviso = '';
  for (;;) {
    await abrirTela(aviso);
    if (!sitePendente) break;
    // O site não conseguiu abrir por cima da tela do teste: abre agora e depois volta.
    sitePendente = false;
    andando = '';
    try {
      await abrirSite();
      aviso = await conferirConta(true);
    } catch (e) {
      anotarErro('entrar', e);
      aviso = 'Não deu para abrir o site.';
    }
  }
  // Fechou no meio de um envio: espera a resposta para gravar o resultado.
  for (let k = 0; /^publicar/.test(andando) && k < 150; k++) await esperar(1000);
}

await principal();
Script.complete();
