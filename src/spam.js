// v8.4.0: "Sniper rápido". O botão "Caçar donos" (tela do item, itens de um anúncio
// aberto e Alvos do Mais) abre uma fila de donos Premium, um por vez, numa tela por
// cima de tudo (sem aba própria). Só leitura: o app nunca manda a trade; o botão
// Abrir trade abre o Roblox e ele manda na mão.
//
// Pedidos de uma caça:
//  - 1 pedido para a lista: a página do item no Rolimon's (~850 KB, guardada por 6 h)
//    traz bc_copies_data (donos Premium, nomes, quando pegaram o item).
//  - v8.6.0: SEM playerinfo por dono. A fila e a aprovação saem só dessa lista e dos trade ads
//    recentes (1 pedido, cache do anuncios-dados): entra quem mexeu no item há ≤ 90 dias, sem
//    hold, sem "já mandei", sem conta oficial; "ativo" = bc_updated ≤ 30 dias OU anunciante
//    (senão "parado"). Ordem: quem OFERECE este item no anúncio, depois outros anunciantes,
//    depois bc_updated mais recente. Upgrade usa só seus itens (sem pedido); o downgrade pede o
//    playerassets SÓ do dono da tela (e do próximo), no ritmo global do api.js.
//  - 403/429/503/HTML = bloqueio global (api.js): para tudo, mostra a contagem e volta sozinho.
//
// Dois lados neste arquivo:
//  - Scriptable (responder, paraPagina...): busca a página, os anunciantes, o inventário
//    do dono da vez e as skins; guarda em dados/spam.json (o localStorage do WebView
//    não persiste). O saldo de Robux fica em dados/robux.json.
//  - Página (paginaSpam): a tela da fila, o montador de trade (downgrade com o
//    inventário do dono, upgrade com seus itens) e o cartão "Robux para trade".
const avaliador = require('avaliador');
const api = require('api');
const cartao = require('cartao');
const anunciosDados = require('anuncios-dados');

const ARQ = 'spam';
const PAGINA_HORAS = 6;
const INFO_MIN = 360; // playerassets (inventário do dono) guardado por 6 h
const FILA_DIAS = 3;

function objeto(x) {
  return x && typeof x === 'object' && !Array.isArray(x) ? x : {};
}

function diasEnviado(cfg) {
  return cfg && cfg.ANUNCIO_JA_ABRI_DIAS > 0 ? cfg.ANUNCIO_JA_ABRI_DIAS : 4;
}

function lerArq(store) {
  if (MEM) return MEM;
  let d = null;
  try {
    d = store.ler(ARQ);
  } catch (e) {
    d = null;
  }
  return objeto(d);
}

// Lê, muda e grava na mesma hora (síncrono): as marcas "já mandei" gravadas
// enquanto uma busca esperava a rede não se perdem.
// v8.5.0: o conteúdo fica em memória (MEM). Gravações "adiáveis" (cache de inventários)
// só vão ao disco quando já passaram 10 s desde a última gravação ou quando há 5 mudanças
// pendentes (a checagem acontece no próximo mudar, não há timer); as demais (já mandei, fila, página, robux)
// gravam na hora, e qualquer outro pedido da página grava o que estiver pendente (gravarPendente).
let MEM = null;
let SUJO = 0;
let ULT_GRAV = 0;
function gravarPendente(store) {
  if (!MEM || !SUJO) return;
  store.gravar(ARQ, MEM);
  SUJO = 0;
  ULT_GRAV = Date.now();
}
function mudar(store, fn, adiar) {
  const d = lerArq(store);
  const n = {
    v: 1,
    enviados: objeto(d.enviados),
    filas: objeto(d.filas),
    paginas: objeto(d.paginas),
    invs: objeto(d.invs),
  };
  fn(n);
  MEM = n;
  SUJO++;
  if (!adiar || SUJO >= 5 || Date.now() - ULT_GRAV >= 10000) {
    store.gravar(ARQ, n);
    SUJO = 0;
    ULT_GRAV = Date.now();
  }
}

// ---------- "já mandei" e fila parada (dados/spam.json) ----------
// enviados: { 'userId|assetId': ms }   (saem depois de ANUNCIO_JA_ABRI_DIAS dias)
// filas: { assetId: { em, vistos: [userId], total } }   (a fila parada de cada item)
// paginas: { assetId: { em, donos } }   (donos Premium, guardados por 6 h)
// invs: { userId: { em, a: { assetId: cópias fora do hold } } }   (playerassets, 6 h)
// v8.6.0: sem playerinfo/neg (arquivos antigos com info/neg/diag são limpos na próxima gravação).

function paraPagina(store, cfg) {
  const d = lerArq(store);
  const agora = Date.now();
  const dias = diasEnviado(cfg);
  const enviados = {};
  const env = objeto(d.enviados);
  for (const k of Object.keys(env)) if (Number(env[k]) >= agora - dias * 86400000) enviados[k] = Number(env[k]);
  const filas = {};
  const fl = objeto(d.filas);
  for (const id of Object.keys(fl)) {
    const f = objeto(fl[id]);
    if (Array.isArray(f.vistos) && f.vistos.length && agora - Number(f.em) < FILA_DIAS * 86400000) {
      filas[id] = { em: Number(f.em), vistos: f.vistos.slice(0, 400).map(String), total: Number(f.total) || 0 };
    }
  }
  return { enviados, filas, dias, filaDias: FILA_DIAS, robux: lerRobux(store) };
}

// Saldo de Robux para trade (dados/robux.json). 0 = sem saldo.
function lerRobux(store) {
  try {
    const n = Math.floor(Number(objeto(store.ler('robux')).saldo));
    return n > 0 && n < 1e9 ? n : 0;
  } catch (e) {
    return 0;
  }
}

function gravarRobux(store, v) {
  const n = Math.floor(Number(v));
  store.gravar('robux', { v: 1, saldo: n > 0 && n < 1e9 ? n : 0 });
}

// chave = 'spam|<userId>|<assetId>' (a mesma que a página manda no abrirtrade).
function lerChave(chave) {
  const m = /^spam\|(\d+)\|(\d+)$/.exec(String(chave || ''));
  return m ? { u: m[1], i: m[2], k: m[1] + '|' + m[2] } : null;
}

function ehChaveSpam(chave) {
  return String(chave || '').indexOf('spam|') === 0;
}

// Grava NA HORA, antes de abrir o Roblox (igual aos Anúncios).
function marcarEnviado(store, cfg, chave, ms) {
  const c = lerChave(chave);
  if (!c) return;
  const lim = Date.now() - diasEnviado(cfg) * 86400000;
  mudar(store, (n) => {
    for (const k of Object.keys(n.enviados)) if (Number(n.enviados[k]) < lim) delete n.enviados[k];
    n.enviados[c.k] = ms;
  });
}

function desmarcarEnviado(store, cfg, chave) {
  const c = lerChave(chave);
  if (!c) return;
  mudar(store, (n) => {
    delete n.enviados[c.k];
  });
}

function salvarFila(store, assetId, vistos, total, fim) {
  mudar(store, (n) => {
    if (fim) {
      delete n.filas[assetId];
      return;
    }
    n.filas[assetId] = { em: Date.now(), vistos: vistos.slice(0, 400), total: total };
    const ids = Object.keys(n.filas).sort((a, b) => n.filas[b].em - n.filas[a].em);
    for (const id of ids.slice(20)) delete n.filas[id];
  });
}

// ---------- Rede ----------
async function pegarJSON(url, segundos) {
  api.checarBloqueio(url);
  const r = new Request(url);
  r.timeoutInterval = segundos || 15;
  r.headers = { Accept: 'application/json' };
  let texto;
  try {
    texto = await r.loadString();
  } catch (e) {
    const er = new Error('falha de rede');
    er.status = 0;
    throw er;
  }
  const status = r.response ? r.response.statusCode : 0;
  if (status !== 200) {
    // v8.5.3: 403/429/503 do rolimons.com = BLOQUEIO (app inteiro para; ninguém é marcado).
    if (api.notarResposta(url, status)) throw api.erroBloqueio(url, 'HTTP ' + status);
    const er = new Error('HTTP ' + status + (status === 429 ? ' (muitos pedidos; espere um pouco)' : ''));
    er.status = status;
    throw er;
  }
  try {
    const j = JSON.parse(texto);
    api.sucessoRede(url);
    return j;
  } catch (e) {
    // HTML no lugar do JSON (página do Cloudflare etc.) também é bloqueio.
    if (/^\s*<|cloudflare|just a moment/i.test(String(texto || '').slice(0, 600)) && /rolimons\.com/i.test(url)) {
      api.marcarBloqueio('HTML em vez de JSON');
      throw api.erroBloqueio(url, 'HTML');
    }
    throw new Error('resposta ilegível');
  }
}

// v8.4.4: só é falha de rede quando não houve resposta (status 0: conexão/timeout) ou o
// servidor deu 5xx. 4xx, success:false e JSON estranho são resposta normal (dono ruim).
function redeCaiu(e) {
  return typeof e.status === 'number' && (e.status === 0 || e.status >= 500);
}

// unix em segundos, em ms ou texto de data -> ms (0 = desconhecido).
function msDe(v) {
  if (typeof v === 'number' && isFinite(v) && v > 0) return v > 1e11 ? v : v * 1000;
  if (typeof v === 'string' && v) {
    if (/^\d+(\.\d+)?$/.test(v)) return msDe(Number(v));
    const t = Date.parse(v);
    return isFinite(t) ? t : 0;
  }
  return 0;
}

// bc_copies_data = { owner_ids, owner_names, bc_serials, bc_updated, ... } (listas paralelas).
function lerDonos(bc) {
  const ids = Array.isArray(bc.owner_ids) ? bc.owner_ids : [];
  const nomes = Array.isArray(bc.owner_names) ? bc.owner_names : [];
  const seriais = Array.isArray(bc.bc_serials) ? bc.bc_serials : [];
  const upd = Array.isArray(bc.bc_updated) ? bc.bc_updated : [];
  const mapa = {};
  for (let i = 0; i < ids.length; i++) {
    const u = String(ids[i]);
    if (!/^\d+$/.test(u)) continue;
    const b = msDe(upd[i]);
    let s = seriais[i];
    if (Array.isArray(s)) s = s[0];
    s = Number(s) > 0 ? Number(s) : null;
    // O mesmo dono com várias cópias: fica a mais recente.
    if (!mapa[u] || b > mapa[u].b) mapa[u] = { u, n: String(nomes[i] || ''), s, b };
  }
  return Object.keys(mapa).map((k) => mapa[k]);
}

// Donos Premium do item (1 pedido de ~850 KB; guardado por 6 h).
async function carregarPagina(store, assetId, forcar) {
  const agora = Date.now();
  const d = lerArq(store);
  const g = objeto(objeto(d.paginas)[assetId]);
  if (!forcar && Array.isArray(g.donos) && agora - Number(g.em) < PAGINA_HORAS * 3600000) {
    return { donos: g.donos, origem: 'guardada', pedidos: 0 };
  }
  const r = await api.buscarPaginaItem(assetId);
  const bc = cartao.extrairVar(r.texto, 'bc_copies_data');
  if (bc === undefined) throw new Error("a página do item não trouxe a lista de donos Premium");
  if (!bc || typeof bc !== 'object') throw new Error('não consegui ler a lista de donos Premium');
  const donos = lerDonos(bc);
  mudar(store, (n) => {
    n.paginas[assetId] = { em: Date.now(), donos };
    const ids = Object.keys(n.paginas).sort((a, b) => n.paginas[b].em - n.paginas[a].em);
    for (const id of ids.slice(6)) delete n.paginas[id];
  });
  return { donos, origem: 'rede', pedidos: 1 };
}

// v8.6.0: quem anuncia nos trade ads recentes (1 pedido, guardado pelo anuncios-dados: respeita
// ANUNCIOS_CACHE_MIN; em bloqueio usa o que está guardado). Por dono da lista: { n: anúncios,
// of: 1 se OFERECE este item em algum anúncio, t: ms do anúncio mais recente }.
// Anúncio = [id, criadoMs, userId, nome, oferta[], robux, pedido[], tags[]].
async function anunciantes(store, cfg, assetId, uids) {
  const r = {};
  let lista = [];
  try {
    const x = await anunciosDados.carregar(store, cfg);
    lista = Array.isArray(x.lista) ? x.lista : [];
  } catch (e) {
    try {
      const salvo = objeto(store.ler('anuncios')).lista;
      lista = Array.isArray(salvo) ? salvo : [];
    } catch (e2) {
      lista = [];
    }
  }
  const quer = {};
  for (const u of uids) quer[u] = 1;
  for (const ad of lista) {
    const u = ad && ad[2] != null ? String(ad[2]) : '';
    if (!u || !quer[u]) continue;
    const c = r[u] || (r[u] = { n: 0, of: 0, t: 0 });
    c.n++;
    if (Array.isArray(ad[4]) && ad[4].indexOf(String(assetId)) >= 0) c.of = 1;
    if (Number(ad[1]) > c.t) c.t = Number(ad[1]);
  }
  return r;
}

// Inventário do dono (players/v1/playerassets/{id}): { assetId: cópias fora do hold
// dele }. 6 h guardado; pausa compartilhada; para no 429.
// Formato: { success, playerAssets: { assetId: [uaid...] }, holds: [uaid...] }.
async function buscarInventarios(store, ids) {
  const mapa = {};
  const falhou = [];
  const novos = {};
  let pedidos = 0;
  let erro = null;
  const cache = objeto(lerArq(store).invs);
  for (const u of ids) {
    if (!/^\d+$/.test(u)) continue;
    const c = objeto(cache[u]);
    if (c.a && Date.now() - Number(c.em) < INFO_MIN * 60000) {
      mapa[u] = c.a;
      continue;
    }
    if (erro && erro.parar) continue;
    await api.pausarRede('rolimons');
    pedidos++;
    try {
      const j = await pegarJSON('https://api.rolimons.com/players/v1/playerassets/' + u, 20);
      if (!j || !j.success || !j.playerAssets || typeof j.playerAssets !== 'object') throw new Error('inventário indisponível');
      const holds = {};
      for (const h of Array.isArray(j.holds) ? j.holds : []) holds[String(h)] = 1;
      const inv = {};
      for (const id of Object.keys(j.playerAssets)) {
        const l = Array.isArray(j.playerAssets[id]) ? j.playerAssets[id] : [j.playerAssets[id]];
        const n = l.filter((x) => !holds[String(x)]).length;
        if (n > 0) inv[id] = n;
      }
      mapa[u] = inv;
      novos[u] = { em: Date.now(), a: inv };
    } catch (e) {
      falhou.push(u);
      erro = { msg: e.message || String(e), parar: e.status === 429, rede: redeCaiu(e), bloqueado: !!e.bloqueado };
    }
  }
  if (Object.keys(novos).length) {
    mudar(store, (n) => {
      for (const u of Object.keys(novos)) n.invs[u] = novos[u];
      const ks = Object.keys(n.invs).sort((x, y) => n.invs[y].em - n.invs[x].em);
      for (const k of ks.slice(150)) delete n.invs[k];
    }, true);
  }
  return { mapa, falhou, pedidos, erro: erro ? erro.msg : null, parou: !!(erro && erro.parar), rede: !!(erro && erro.rede) };
}

// Skins (corpo inteiro) em lote: 1 pedido para até 30 donos. Usa o mesmo arquivo
// de skins do app (dados/avatares.json).
async function buscarAvatares(store, ids) {
  const mapa = {};
  const agora = Date.now();
  const cache = objeto(store.ler('avatares'));
  const faltam = [];
  for (const u of ids.slice(0, 30)) {
    if (!/^\d+$/.test(u)) continue;
    const c = objeto(cache[u]);
    if (c.url && agora - Number(c.em) < 24 * 3600000) mapa[u] = c.url;
    else faltam.push(u);
  }
  if (!faltam.length) return mapa;
  try {
    const j = await pegarJSON(
      'https://thumbnails.roblox.com/v1/users/avatar?userIds=' + faltam.join(',') + '&size=420x420&format=Png&isCircular=false',
      15
    );
    const novos = {};
    const dados = j && Array.isArray(j.data) ? j.data : [];
    for (const d of dados) {
      if (d && d.imageUrl && d.state === 'Completed') {
        mapa[String(d.targetId)] = d.imageUrl;
        novos[String(d.targetId)] = d.imageUrl;
      }
    }
    if (Object.keys(novos).length) {
      const c2 = objeto(store.ler('avatares'));
      for (const u of Object.keys(novos)) c2[u] = { url: novos[u], em: Date.now() };
      store.gravar('avatares', c2);
    }
  } catch (e) {
    // sem skin: a página mostra o quadro vazio
  }
  return mapa;
}

function lerQuery(url) {
  const r = {};
  const i = String(url).indexOf('?');
  if (i < 0) return r;
  for (const par of String(url).slice(i + 1).split('&')) {
    const j = par.indexOf('=');
    if (j < 0) continue;
    let v = par.slice(j + 1);
    try {
      v = decodeURIComponent(v);
    } catch (e) {
      // fica como veio
    }
    r[par.slice(0, j)] = v;
  }
  return r;
}

// Atende um pedido da página (PONTE + 'spam?a=...'). Devolve o que a página
// recebe em window.receberSpam, ou null (pedidos que só gravam).
// v8.5.2: nenhuma exceção do Scriptable some em silêncio: vira resposta com o dono (u) e o motivo,
// para a página mostrar e seguir (antes a resposta vinha sem u e o pedido ficava "em voo").
async function responder(store, cfg, q) {
  api.ligarBloqueio(store);
  try {
    return await responderInterno(store, cfg, q);
  } catch (e) {
    return { a: q.a, q: q.q, i: q.i, u: q.u, erro: 'Scriptable: ' + ((e && e.message) || String(e)), excecao: true, parou: !!(e && e.status === 429), bloq: api.estadoBloqueio() };
  }
}

async function responderInterno(store, cfg, q) {
  const a = q.a;
  if (a !== 'dono') gravarPendente(store);
  const lista = (s) => String(s || '').split(',').filter((x) => /^\d+$/.test(x)).slice(0, 400);
  if (a === 'pagina') {
    if (!/^\d+$/.test(q.i || '')) throw new Error('item inválido');
    try {
      const r = await carregarPagina(store, q.i, q.forcar === '1');
      const an = await anunciantes(store, cfg, q.i, r.donos.map((d) => d.u));
      return { a, q: q.q, i: q.i, donos: r.donos, an, origem: r.origem, pedidos: r.pedidos, ritmo: api.ritmoPorMin() };
    } catch (e) {
      return { a, q: q.q, i: q.i, erro: e.message || String(e), parou: e.status === 429, bloq: api.estadoBloqueio() };
    }
  }
  if (a === 'dono') {
    // v8.6.0: SÓ o inventário (playerassets) do dono que vai aparecer na tela, e só quando a trade
    // sugerida pode ser downgrade (a página decide). Sem playerinfo.
    const u = String(q.u || '');
    if (!/^\d+$/.test(u)) throw new Error('dono inválido');
    let inv = null;
    let falhaInv = false;
    let parou = false;
    let erro = null;
    let rede = false;
    const rv = await buscarInventarios(store, [u]);
    rede = rv.rede;
    if (rv.mapa[u]) inv = rv.mapa[u];
    else falhaInv = true;
    if (rv.parou) parou = true;
    erro = rv.erro;
    return { a, q: q.q, i: q.i, u, inv, falhaInv, parou, erro, rede, bloq: api.estadoBloqueio(), ritmo: api.ritmoPorMin() };
  }
  if (a === 'avatar') {
    return { a, q: q.q, mapa: await buscarAvatares(store, lista(q.ids).slice(0, 30)) };
  }
  if (a === 'fila') {
    if (!/^\d+$/.test(q.i || '')) return null;
    salvarFila(store, q.i, lista(q.v), Number(q.n) || 0, q.fim === '1');
    return null;
  }
  if (a === 'robux') {
    gravarRobux(store, q.v);
    return null;
  }
  return null;
}

// ---------- Página (WebView) ----------
// A tela da fila: fica escondida no fim do <body> e abre por cima de tudo (item, Alvos).
function tela(cfg, erro) {
  if (erro) return '';
  return '<div id="sp-tela" class="ti oculto" role="dialog" aria-modal="true" aria-label="Caçar donos"><div class="ti-corpo"><div id="sp-raiz"></div></div>' +
    // v8.8.0: o "‹ Voltar" fixo embaixo, como nas outras telas cheias (saiu o do topo).
    '<div class="ti-pe"><button type="button" class="ti-voltar" data-sp="sair">‹ Voltar</button></div></div>';
}

function css() {
  return `
/* ===== Sniper rápido (v8.4.0): fila "Caçar donos" por cima de tudo ===== */
#sp-tela{z-index:60}
html.sp-aberta,html.sp-aberta body{overflow:hidden}
#sp-raiz{display:flex;flex-direction:column;gap:12px}
/* v8.29 (protótipo Mosaico P2): blocos de canto grande (22px), fotos grandes, números largos,
   cores cheias (verde ganho, rosa pago, lilás Robux/hold, azul RAP), sem degrau, gap 12px. */
.sp-gx{font-family:var(--f-grifo,inherit);font-stretch:112%;font-weight:800;letter-spacing:-.01em;line-height:1.05;font-variant-numeric:tabular-nums}
.sp-ic{display:inline-grid;place-items:center;flex:none;width:28px;height:28px;border-radius:50%;background:var(--card2);color:var(--on-status)}
.sp-ic svg,.sp-ic .rbx{width:60%;height:60%;vertical-align:0}
.sp-ic.l{background:var(--hold);color:var(--on-hold,var(--on-status))}
.sp-top{display:flex;align-items:center;gap:10px;padding:0 2px}
.sp-ti{flex:none;width:44px;height:44px;box-sizing:border-box;padding:4px;border-radius:12px;background:var(--card2);object-fit:contain;display:grid;place-items:center;font-weight:800;color:var(--sub)}
.sp-nome{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:15px;font-weight:800;color:var(--sub)}
.sp-n{margin-left:auto;font-family:var(--f-grifo,inherit);font-stretch:112%;font-weight:800;font-size:28px;line-height:1;white-space:nowrap;font-variant-numeric:tabular-nums}
.sp-n i{font-style:normal;font-size:15px;color:var(--sub)}
.sp-sec{display:flex;align-items:baseline;gap:10px;padding:2px 2px 0}
.sp-sec b{font-family:var(--f-grifo,inherit);font-stretch:112%;font-weight:800;font-size:17px}
.sp-k{font-size:12.5px;color:var(--sub);font-weight:600}
.sp-v{font-weight:800;font-size:15px}
.sp-pc{box-sizing:border-box;padding:12px;border-radius:22px;background:var(--card);border:1px solid var(--borda)}
.sp-img{flex:none;width:84px;height:84px;box-sizing:border-box;padding:6px;border-radius:16px;background:var(--card2);object-fit:contain;display:grid;place-items:center;font-size:24px;font-weight:800;color:var(--sub)}
.sp-it{display:flex;align-items:center;gap:12px;padding:12px;border-radius:22px;background:var(--card);border:1px solid var(--borda)}
.sp-it .sp-tit2{font-size:20px}
/* v8.8.0: o visual vem da classe .btn (e .btn.sec); aqui a altura e o canto do mosaico. */
.sp-btn{min-height:52px;width:100%;border-radius:14px}
/* Presos logo acima do "‹ Voltar" fixo (.ti-pe: 65px + a folga do iPhone): nunca ficam
   cobertos, por mais alto que seja o cartão da trade. */
.sp-botoes{position:sticky;bottom:calc(65px + max(12px,env(safe-area-inset-bottom)));z-index:2;display:grid;grid-template-columns:1fr 2fr;gap:12px;margin:0 -16px;padding:8px 16px;background:var(--bg)}
/* OLED: o .btn do tema é só contorno; o "Abrir trade" é o botão principal, cheio. */
[data-tema=oled] #sp-tela .sp-btn[data-sp=abrir]{background:var(--acc-fundo);color:var(--on-acc)}
[data-tema=oled] #sp-tela .sp-btn[data-sp=abrir]:active{background:var(--acc-press)}
.sp-prog{display:flex;gap:4px}
.sp-prog span{flex:1;min-width:2px;height:8px;border-radius:4px;background:var(--card2)}
.sp-prog span.f{background:var(--sub);opacity:.55}
.sp-prog span.a{background:var(--pos)}
/* Trade: Dou | Recebo em blocos, seta no meio, ganho cheio embaixo */
.sp-trd{position:relative;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px}
.sp-lado{position:relative;min-width:0;min-height:186px;box-sizing:border-box;padding:30px 8px 10px;border-radius:14px;background:var(--card2);text-align:center;display:flex;flex-direction:column;align-items:center}
.sp-lado.rec{box-shadow:inset 0 0 0 1.5px var(--borda)}
.sp-quem{position:absolute;top:9px;left:11px;font-size:11px;font-weight:700;color:var(--sub)}
.sp-quem b{color:var(--fg);font-weight:800;font-variant-numeric:tabular-nums}
.sp-fts{display:flex;flex-wrap:wrap;justify-content:center;gap:4px;margin:4px 0 6px}
.sp-ft{display:grid;place-items:center;width:84px;height:84px;border-radius:12px;object-fit:contain;font-size:22px;font-weight:800;color:var(--sub)}
span.sp-ft{background:var(--card)}
.sp-fts.n2 .sp-ft,.sp-fts.n3 .sp-ft,.sp-fts.n4 .sp-ft{width:54px;height:54px;font-size:16px}
.sp-fts.n3,.sp-fts.n4{display:grid;grid-template-columns:repeat(2,54px)}
.sp-fts.n3 .sp-ft:last-child{grid-column:1/-1;justify-self:center}
.sp-nms{max-width:100%;font-size:12.5px;font-weight:700;line-height:1.25;overflow-wrap:anywhere}
.sp-vl{margin-top:1px;font-size:11.5px;font-weight:700;color:var(--sub);font-variant-numeric:tabular-nums}
.sp-rbx{display:inline-flex;align-items:center;gap:4px;margin-top:8px;padding:3px 9px;border-radius:999px;background:var(--hold);color:var(--on-hold,var(--on-status));font-size:12px;font-weight:800;font-variant-numeric:tabular-nums}
.sp-rbx .rbx{width:12px;height:12px;vertical-align:0}
.sp-seta{position:absolute;z-index:2;left:50%;top:80px;transform:translateX(-50%);display:grid;place-items:center;width:34px;height:34px;box-sizing:border-box;border-radius:50%;background:var(--bg);border:2.5px solid var(--pos);color:var(--pos);pointer-events:none}
.sp-seta svg{width:16px;height:16px;fill:none;stroke:currentColor;stroke-width:3.2;stroke-linecap:round;stroke-linejoin:round}
.sp-gan{grid-column:1/3;display:flex;align-items:center;justify-content:space-between;gap:8px;min-height:62px;padding:0 16px;border-radius:14px;background:var(--pos);color:var(--on-status)}
.sp-gan small{font-size:12px;font-weight:800}
.sp-gan b{font-size:28px;white-space:nowrap}
.sp-nota{margin-top:6px;padding:10px 12px;border-radius:14px;background:var(--card2);font-size:12.5px;font-weight:600;line-height:1.4;color:var(--sub)}
.sp-nota b{color:var(--fg)}
.sp-nrb{display:flex;align-items:center;gap:10px}
/* Dono da vez */
.sp-skin{display:block;flex:none;width:96px;height:136px;border-radius:16px;background:var(--card2);object-fit:cover;object-position:50% 12%}
.sp-dono{display:flex;gap:12px;align-items:center}
.sp-dono .sp-cx{flex:1;min-width:0}
.sp-dono .sp-u{font-size:22px;overflow-wrap:anywhere}
.sp-tags{display:flex;flex-wrap:wrap;gap:6px;margin-top:10px}
.sp-tag{padding:5px 10px;border-radius:999px;background:var(--card2);color:var(--fg);font-size:12px;font-weight:800}
.sp-tag.of{background:var(--rap);color:var(--on-status)}
/* Depois de abrir */
.sp-feito{display:flex;align-items:center;gap:12px;padding:14px;background:var(--pos);border-color:var(--pos);color:var(--on-status)}
.sp-ok{display:grid;place-items:center;flex:none;width:34px;height:34px;border-radius:50%;background:var(--on-status);color:var(--pos)}
.sp-ok svg{width:60%;height:60%;fill:none;stroke:currentColor;stroke-width:3;stroke-linecap:round;stroke-linejoin:round}
.sp-feito div{flex:1;font-size:14.5px;font-weight:600;line-height:1.35}
.sp-feito b{font-weight:800}
.sp-prox{display:flex;align-items:center;gap:12px;padding:10px 12px}
.sp-prox .sp-tags{margin-top:6px}
.sp-av{flex:none;width:44px;height:44px;border-radius:50%;overflow:hidden;background:var(--card2)}
.sp-av img{display:block;width:100px;height:100px;max-width:none;margin:-4px 0 0 -28px}
.sp-msg{margin:0;padding:0 2px;color:var(--sub);font-size:13.5px;font-weight:600;line-height:1.4}
.sp-msg.cen{text-align:center}
.sp-msg.cola{padding:8px 0 0}
.sp-achl{display:flex;align-items:center;justify-content:space-between;gap:10px}
.sp-tit,.sp-tit2{font-size:var(--fs-5)}
.sp-cx{flex:1;min-width:0}
.sp-k.em{margin-top:4px}
#sp-ach{color:var(--fg);font-weight:700}
.sp-esq{background:var(--card2);animation:pisca 1.2s ease-in-out infinite alternate}
.sp-esq1{height:248px}
.sp-esq2{height:162px}
@media (prefers-reduced-motion:reduce){.sp-esq{animation:none}}
.sp-fora{margin:10px 0 0;padding:0;list-style:none;display:flex;flex-direction:column;gap:6px;font-size:var(--fs-2);color:var(--sub)}
.sp-fora li{padding:10px 12px;border-radius:14px;background:var(--card2)}
.sp-fora b{color:var(--fg)}
.sp-pc .sp-btn{margin-top:12px}
.sp-prox.sp-apagada{opacity:.6}
.sp-x{flex:none;border:0;background:var(--card2);color:var(--fg);border-radius:999px;font-size:12.5px;font-weight:800;height:32px;padding:0 13px;align-self:center;position:relative;vertical-align:middle}
/* v8.8.0: área de toque de 44 px sem esticar a linha (a caixa invisível passa do botão). */
.sp-x::after{content:"";position:absolute;left:0;right:0;top:50%;height:44px;transform:translateY(-50%)}
/* Perfil: Robux para trade (v8.3.0). v8.29: bloco do mosaico com ícone lilás e número grande. */
.rb-card{display:flex;align-items:center;gap:12px;margin:10px 0;min-height:60px;padding:0 14px;border-radius:16px}
.rb-card>.sp-ic{width:36px;height:36px}
.rb-card .rb-t{flex:1;min-width:0;display:flex;flex-direction:column;justify-content:center}
.rb-card .rb-n{font-family:var(--f-grifo,inherit);font-stretch:112%;font-weight:800;font-size:22px;line-height:1.05;margin:0;white-space:nowrap;font-variant-numeric:tabular-nums}
.rb-card .sp-k{font-size:12px;white-space:nowrap}
.rb-card input{width:100%;min-width:80px;box-sizing:border-box;height:44px;border-radius:12px;border:1px solid var(--borda);background:var(--bg);color:var(--fg);font:700 16px/1.2 var(--f-ui);padding:0 12px}
.rb-card button{flex:none;position:relative;min-height:36px;height:36px;padding:0 13px;white-space:nowrap;border-radius:999px;font-size:12.5px;font-weight:800}
.rb-card button svg{display:block;width:18px;height:18px;fill:none;stroke:currentColor;stroke-width:2.4;stroke-linecap:round;stroke-linejoin:round}
.rb-card button::after{content:"";position:absolute;left:-4px;right:-4px;top:50%;height:44px;transform:translateY(-50%)}
`;
}

// Roda no WebView (vem depois do script do avaliador: usa TH_D e TH_P).
// D = dados do avaliador; P = parâmetros dele (P.ponte); PS = parâmetros da fila.
function paginaSpam(D, P, PS) {
  var C = D.catalogo || {};
  var THUMBS = D.miniaturas || {};
  var raiz = document.getElementById('sp-raiz');
  var tela = document.getElementById('sp-tela');
  var MEU = String(PS.meuId || '');
  var DIA = 86400000;
  // Filtros da fila (um lugar só, fáceis de mudar):
  //  recenteDias: (a) pegou o item há no máximo N dias; holdDias: ainda em hold (fora);
  //  ativoDias (v8.6.0): "ativo" = mexeu no item há ≤ N dias (bc_updated) OU anuncia nos trade ads;
  //  quem só tem 31–90 dias e nenhum anúncio é "parado" (reprovado, sem pedido).
  //  (b) Premium: a lista bc_copies_data já é só de donos Premium.
  //  Ordem (prioridade()): oferece este item no anúncio > outro anunciante > bc_updated mais recente.
  //  alvoAprovados (v8.4.3): a busca segue sozinha até juntar N donos aprovados (passam em tudo).
  var FILTROS = { recenteDias: 90, holdDias: 2, ativoDias: 30, alvoAprovados: 30 };
  var HOLD_DIAS = FILTROS.holdDias;
  var ENV = {};
  var FILAS = PS.filas || {};
  var ROBUX = Number(PS.robux) || 0;
  var MAXI = Math.min(4, Number(P.maxItens) || 4);
  var AV = {};
  var AVPED = {};
  var DET = {};
  var SESSAO = 0;
  var RB_EDITA = false;
  var S = null;
  (function () {
    var lim = Date.now() - (PS.dias || 4) * DIA;
    for (var k in PS.enviados || {}) if (Number(PS.enviados[k]) >= lim) ENV[k] = Number(PS.enviados[k]);
  })();
  var ICONES = {
    certo: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12l5 5 9-10"/></svg>',
    // O mesmo desenho de ICONES.lapis do cartao.js.
    lapis: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20l4-1L19 8l-3-3L5 16zM14 7l3 3"/></svg>'
  };

  // tela: 0 fechada, 1 carregando a lista, 2 dono da vez, 3 "mandei" (Desfazer/Próximo), 4 fim.
  function novoEstado() {
    return {
      tela: 0, item: null, plano: null, donos: [], mapa: {}, an: {}, fila: [], pos: 0, vistos: {}, base: 0,
      nEnv: 0, nAuto: 0, achou: 0, nParado: 0, filaTodos: [], hold: [], pedido: {}, pausa: false, retomar: 0, falhas: 0, avisoRede: false, erro: null, depois: null
    };
  }
  S = novoEstado();

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; });
  }
  function num(n) {
    n = Math.round(Number(n) || 0);
    return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  }
  function dec1(n) { return (Math.round(Math.abs(n) * 10) / 10).toFixed(1).replace('.', ','); }
  // "pegou há N dias": desde que a cópia dele foi atualizada na lista Premium.
  function temHa(b) {
    if (!b) return 'sem data de quando pegou';
    var d = Math.max(0, Math.floor((Date.now() - b) / DIA));
    return 'pegou há ' + d + (d === 1 ? ' dia' : ' dias');
  }
  // Contagem regressiva do hold ("libera em 1d 4h", "libera em 40min").
  function liberaTxt(t) {
    var min = Math.max(1, Math.ceil((t - Date.now()) / 60000));
    var dd = Math.floor(min / 1440), hh = Math.floor((min % 1440) / 60), mm = min % 60;
    if (dd >= 1) return 'libera em ' + dd + 'd' + (hh ? ' ' + hh + 'h' : '');
    if (hh >= 1) return 'libera em ' + hh + 'h' + (mm ? ' ' + mm + 'min' : '');
    return 'libera em ' + mm + 'min';
  }
  function vv(c) { return c[3] > 0 ? c[3] : (c[2] > 0 ? c[2] : 0); }
  function itemDe(id) {
    var c = C[id];
    if (!c) return { id: String(id), nome: 'Item ' + id, sigla: '', value: 0, rap: 0 };
    return { id: String(id), nome: String(c[0] || ''), sigla: String(c[1] || ''), value: c[3] > 0 ? c[3] : 0, rap: c[2] >= 0 ? c[2] : 0 };
  }
  function imagem(id, cls) {
    var u = THUMBS[id];
    if (u) return '<img class="' + cls + '" src="' + esc(u) + '" alt="">';
    var it = itemDe(id);
    return '<span class="' + cls + '" aria-hidden="true">' + esc((it.sigla || it.nome || '?').charAt(0).toUpperCase()) + '</span>';
  }
  function pedir(a, params) {
    var f = document.createElement('iframe');
    f.style.display = 'none';
    f.src = P.ponte + 'spam?a=' + a + '&q=' + SESSAO + (params ? '&' + params : '') + '&t=' + Date.now();
    document.body.appendChild(f);
    setTimeout(function () { if (f.parentNode) f.parentNode.removeChild(f); }, 5000);
  }
  function pedirMini(ids) {
    if (window.thPedirMiniaturas && ids.length) { try { window.thPedirMiniaturas(ids); } catch (e) {} }
  }

  // ---------- Montador de trade (0 pedidos: catálogo + seus itens + inventário do dono) ----------
  // Item seguro para RECEBER: as mesmas regras dos Anúncios (projected, demanda
  // terrível, RAP subindo demais em 24h) + giro vermelho (vendas/dia; sem vendas,
  // demanda baixa já conta como vermelho).
  function giroNeg(id, c) {
    var ln = D.linhas ? D.linhas[id] : null;
    if (ln && ln.v != null && typeof giroCor === 'function') {
      try { return giroCor(ln.v, vv(c), P.giro) === 'neg'; } catch (e) {}
    }
    var lim = P.giro && P.giro.demVermelha != null ? P.giro.demVermelha : 1;
    return c[4] >= 0 && c[4] <= lim;
  }
  function seguroRec(id) {
    var c = C[id];
    if (!c) return false;
    if ((c[6] & 1) || c[4] === 0) return false;
    if (c[7] != null && c[7] >= P.alertaRap24) return false;
    if (vv(c) <= 0) return false;
    return !giroNeg(id, c);
  }
  function meusLivres() {
    var inv = D.inventario || [], r = [];
    for (var k = 0; k < inv.length; k++) {
      var x = inv[k];
      if (x[3]) continue; // em hold
      var c = C[String(x[1])];
      if (!c) continue;
      var v = vv(c);
      if (v <= 0) continue;
      r.push({ id: String(x[1]), uaid: String(x[0]), v: v });
    }
    return r;
  }
  function pctDe(td, tr) { return td > 0 ? ((tr - td) / td) * 100 : 0; }
  // No upgrade, "paga" é sempre sobre a base do que ELE dá (tr), então 1% nunca vira 0,99%.
  function pagaDe(td, tr) { return tr > 0 ? ((td - tr) / tr) * 100 : 0; }

  // Robux sugerido: sai do saldo, o dono fica com 70%, no máximo 50% do valor que
  // eu dou, e a trade já fecha sem ele. Aproxima a vantagem do meio entre a atual
  // e o mínimo (+9,5% no downgrade, 5% de OP no upgrade).
  // RG-2 (16/12): a SUA vantagem conta o Robux CHEIO (o que sai do seu saldo); os
  // 70% são só o que ele recebe (ele).
  function sugerirRobux(tipo, td, tr, pct) {
    if (ROBUX < 50) return null;
    var r;
    if (tipo === 'down') r = tr / (1 + ((pct + 9.5) / 2) / 100) - td;
    else r = tr * (1 + ((pagaDe(td, tr) + 5) / 2) / 100) - td;
    r = Math.min(r, ROBUX, td * 0.5);
    r = Math.floor(r / 50) * 50;
    while (r >= 50) {
      if (tipo === 'down') {
        var com = pctDe(td + r, tr);
        if (com >= 9.5) return { r: r, ele: Math.floor(0.7 * r), com: com };
      } else {
        var pg = pagaDe(td + r, tr);
        if (pg <= 5) return { r: r, ele: Math.floor(0.7 * r), com: pg };
      }
      r -= 50;
    }
    return null;
  }

  // Upgrade (não depende do dono: ele recebe só o item caçado): seus itens livres somando
  // de 1% a 5% a mais que o item (1% a 5% de OP, nunca menos de 1%); menos peças ganha.
  function achaUp(meus, vL, L) {
    var base = meus.slice().sort(function (a, b) { return b.v - a.v; }).slice(0, 40);
    var lo = 1.01 * vL, hi = 1.05 * vL;
    var melhor = null, melhorSc = 1e9, visitas = 0;
    function rec(ini, set, soma) {
      if (visitas > 150000) return;
      for (var k = ini; k < base.length; k++) {
        var s = soma + base[k].v;
        if (s > hi) continue;
        visitas++;
        set.push(base[k]);
        if (s >= lo) {
          var paga = pagaDe(s, vL);
          if (paga >= 1 && paga <= 5) {
            var sc = 3 * set.length + paga;
            if (sc < melhorSc) { melhorSc = sc; melhor = { set: set.slice(), td: s, paga: paga }; }
          }
        }
        if (set.length < MAXI) rec(k + 1, set, s);
        set.pop();
      }
    }
    rec(0, [], 0);
    if (!melhor) return null;
    var pct = pctDe(melhor.td, vL);
    return {
      tipo: 'up', td: melhor.td, tr: vL, pct: pct, paga: melhor.paga, lead: L,
      dou: melhor.set.map(function (s) { return { id: s.id, v: s.v }; }), rec: [{ id: L, v: vL }],
      rbx: sugerirRobux('up', melhor.td, vL, pct)
    };
  }

  // O que dá para planejar sem o dono: quais itens meus servem de downgrade (até 8) e o upgrade.
  function planejar(L) {
    var c = C[L];
    var vL = c ? vv(c) : 0;
    var p = { vL: vL, cand: [], up: null, precisaInv: false, semPreco: vL <= 0, semItens: false };
    if (vL <= 0) return p;
    var meus = meusLivres().filter(function (m) { return m.id !== L; });
    p.semItens = !meus.length;
    var vistos = {}, cand = [];
    meus.forEach(function (m) {
      if (vistos[m.id]) return;
      vistos[m.id] = 1;
      if (vL <= 0.9 * m.v && vL >= 0.15 * m.v) cand.push(m);
    });
    cand.sort(function (a, b) { return Math.abs(vL / a.v - 0.5) - Math.abs(vL / b.v - 0.5); });
    p.cand = cand.slice(0, 8);
    p.precisaInv = p.cand.length > 0;
    try { p.up = achaUp(meus, vL, L); } catch (e) { p.up = null; }
    return p;
  }

  // Downgrade REAL: eu dou 1 item, recebo o item caçado + 1 ou 2 peças que ELE tem (fora
  // do hold dele), seguras, somando de +9,5% a +12% do que eu dou.
  function downReal(inv) {
    var p = S.plano, L = S.item, vL = p.vL;
    if (!p.cand.length || !inv || !inv[L]) return null;
    var pool = [];
    for (var id in inv) {
      if (id === L || !C[id] || !seguroRec(id)) continue;
      pool.push({ id: id, v: vv(C[id]), dem: C[id][4] });
    }
    pool.sort(function (a, b) { return (b.dem - a.dem) || (b.v - a.v); });
    pool = pool.slice(0, 150);
    var melhor = null, melhorSc = -1e9, melhorM = null;
    p.cand.forEach(function (m) {
      var td = m.v, lo = 1.095 * td, hi = 1.12 * td;
      function considera(set) {
        var soma = vL, dm = 0, mn = 9;
        for (var q = 0; q < set.length; q++) { soma += set[q].v; dm += set[q].dem; if (set[q].dem < mn) mn = set[q].dem; }
        dm = dm / set.length;
        var sc = 10 * dm + 5 * mn - 4 * set.length - Math.abs(pctDe(td, soma) - 10.5) * 0.5 - (mn < 2 ? 15 : 0) - td * 1e-6;
        if (sc > melhorSc) { melhorSc = sc; melhor = set.slice(); melhorM = m; }
      }
      for (var a = 0; a < pool.length; a++) {
        if (pool[a].id === m.id) continue;
        var s2 = vL + pool[a].v;
        if (s2 > hi) continue;
        if (s2 >= lo) considera([pool[a]]);
        if (MAXI < 3) continue;
        for (var b = a + 1; b < pool.length; b++) {
          if (pool[b].id === m.id) continue;
          var s3 = s2 + pool[b].v;
          if (s3 >= lo && s3 <= hi) considera([pool[a], pool[b]]);
        }
      }
    });
    if (!melhor) return null;
    var tr = vL;
    melhor.forEach(function (s) { tr += s.v; });
    var pct = pctDe(melhorM.v, tr);
    return {
      tipo: 'down', td: melhorM.v, tr: tr, pct: pct, lead: L,
      dou: [{ id: melhorM.id, v: melhorM.v }],
      rec: [{ id: L, v: vL }].concat(melhor.map(function (s) { return { id: s.id, v: s.v }; })),
      rbx: sugerirRobux('down', melhorM.v, tr, pct)
    };
  }
  // Downgrade com o que ele tem; se não fechar, o upgrade; senão { vazio }. Sem value no item: { livre }.
  function resolverTrade(det) {
    var p = S.plano;
    if (p.semPreco) return { livre: true };
    var t = det.inv ? downReal(det.inv) : null;
    if (!t) t = p.up;
    return t || { vazio: true };
  }

  // ---------- Fila ----------
  function dono(u) { return S.mapa[u] || { u: u, n: u, s: null, b: 0 }; }
  function chaveDet(u) { return S.item + '|' + u; }
  // v8.6.0: a trade de UPGRADE usa só os seus itens (sem pedido), então vale para qualquer dono.
  // Só o DOWNGRADE precisa do inventário do dono (playerassets): quando o plano pode ter downgrade
  // (precisaInv) o dono só aparece depois que o inventário dele chegou (ou falhou: aí fica o upgrade).
  function tradeBase() {
    if (!S.tradeBase) {
      try { S.tradeBase = resolverTrade({ inv: null }); } catch (e) { S.tradeBase = { vazio: true }; S.ultErro = 'montar trade: ' + (e && e.message || e); }
    }
    return S.tradeBase;
  }
  function detDe(u) {
    var d = DET[chaveDet(u)];
    if (d) return d;
    if (S.plano.precisaInv) return undefined;
    if (!S.detBase) S.detBase = { info: null, inv: null, falhaInv: false, erro: null, trade: tradeBase() };
    return S.detBase;
  }
  // Ordem sem pedido: 2 = OFERECE este item em algum anúncio; 1 = outro anunciante; 0 = só a lista.
  function prioridade(d) {
    var a = S.an[d.u];
    return a && a.of ? 2 : (a && a.n > 0 ? 1 : 0);
  }

  // Monta a fila da lista Premium: tira hold, "já mandei", contas oficiais, quem pegou há mais de
  // 90 dias e quem está "parado" (31–90 dias sem anúncio). Tudo sem pedido.
  function montarFila() {
    var agora = Date.now(), fila = [];
    S.mapa = {};
    S.nEnv = 0;
    S.hold = [];
    S.donos.forEach(function (d) {
      S.mapa[d.u] = d;
      if (d.u === MEU) return;
      // Contas oficiais (Roblox = 1 e as primeiras contas) nunca respondem trade.
      if (Number(d.u) < 100 || /^roblox$/i.test(d.n || '')) return;
      if (ENV[d.u + '|' + S.item]) { S.nEnv++; return; }
      if (d.b && agora - d.b < HOLD_DIAS * DIA) { S.hold.push(d); return; }
      fila.push(d);
    });
    // v8.4.1: a lista Premium NÃO traz "último online". Sem pedido extra, o melhor sinal de
    // atividade é a data em que o dono pegou/mexeu na cópia (bc_updated): (a) só entra quem
    // mexeu há no máximo FILTROS.recenteDias; a ordem é a mais recente primeiro.
    fila = fila.filter(function (d) { return d.b > 0 && agora - d.b <= FILTROS.recenteDias * DIA; });
    // "Ativo": mexeu há ≤ 30 dias OU anuncia. O resto é "parado".
    S.nParado = 0;
    fila = fila.filter(function (d) {
      if (agora - d.b <= FILTROS.ativoDias * DIA || prioridade(d) > 0) return true;
      S.nParado++;
      return false;
    });
    function tAnuncio(d) { var a = S.an[d.u]; return a ? a.t || 0 : 0; }
    fila.sort(function (a, b) {
      return (prioridade(b) - prioridade(a)) || (prioridade(a) > 0 ? tAnuncio(b) - tAnuncio(a) : 0) || ((b.b || 0) - (a.b || 0));
    });
    S.hold.sort(function (a, b) { return a.b - b.b; });
    var todos = fila.length;
    S.fila = fila.map(function (d) { return d.u; }).filter(function (u) { return !S.vistos[u]; });
    S.base = todos - S.fila.length;
    S.filaTodos = S.fila.slice();
    S.pos = 0;
  }

  function pronto(u) { return !!detDe(u); }
  // v8.6.0: só o inventário do dono da tela e do PRÓXIMO (um pedido por vez, no ritmo global do
  // api.js). Sem downgrade possível (!precisaInv) não há pedido nenhum.
  function garantir() {
    if (S.pausa || S.tela < 2 || S.tela > 3) return;
    if (!S.plano.precisaInv) return;
    // Na tela "mandei" o dono já saiu do foco: o que importa é quem vem a seguir.
    var desl = S.tela === 3 ? 1 : 0;
    var ini = S.pos + desl;
    var atual = S.fila[ini];
    if (atual && !pronto(atual)) {
      if (!S.pedido[atual]) pedirDono(atual);
      return;
    }
    if (Object.keys(S.pedido).length) return;
    var seguinte = S.fila[ini + 1];
    if (seguinte && !pronto(seguinte)) pedirDono(seguinte);
  }
  // Donos aprovados: com trade boa (upgrade só com os seus itens vale já, sem esperar a rede) e
  // não reprovados. Quem ainda não teve o inventário lido conta pela trade de upgrade.
  function achados() {
    var n = 0, base = tradeBase();
    S.fila.forEach(function (u) {
      var d = detDe(u);
      if (d) { if (!ruim(d, u)) n++; }
      else if (!base.vazio) n++;
    });
    return Math.min(n, FILTROS.alvoAprovados);
  }
  function achTxt() {
    var n = achados();
    return n + (n === 1 ? ' trade boa de ' : ' trades boas de ') + FILTROS.alvoAprovados;
  }
  function atualizarContador() {
    var e = raiz.querySelector('#sp-ach');
    if (e) e.textContent = achTxt();
  }
  // Pausa do Rolimon's: tenta de novo sozinho depois de um tempo (o botão manual continua).
  // v8.5.3: no bloqueio (S.bloq) a volta é no fim da pausa (5/15/30 min); senão em 90 s.
  function agendarRetomada(espera) {
    if (S.retomar) { if (!espera) return; clearTimeout(S.retomar); }
    var meu = SESSAO;
    S.retomar = setTimeout(function () {
      if (SESSAO !== meu) return;
      S.retomar = 0;
      if (S.pausa) tentar();
    }, espera || 90000);
  }
  // Resposta com parou: guarda o bloqueio (se houve) e agenda a volta.
  function marcarPausa(r) {
    S.pausa = true;
    S.avisoRede = false;
    S.bloq = r && r.bloq ? r.bloq : null;
    agendarRetomada(S.bloq ? Math.max(1000, S.bloq.ate - Date.now() + 1000) : 0);
  }
  function faltaTxt() {
    var s = Math.max(0, Math.round(((S.bloq ? S.bloq.ate : 0) - Date.now()) / 1000));
    return s >= 60 ? Math.ceil(s / 60) + ' min' : s + ' s';
  }
  // Cada pedido tem um id; o timer de 120 s é cancelado quando o dono responde/falha e só vale
  // se ainda for o mesmo pedido (nunca gera falha falsa nem pedido duplicado).
  var PEDID = 0;
  function soltarPedido(u) {
    delete S.pedido[u];
    if (S.tmr && S.tmr[u]) { clearTimeout(S.tmr[u]); delete S.tmr[u]; }
  }
  function pedirDono(u) {
    var id = ++PEDID;
    S.pedido[u] = id;
    S.pedidoT = S.pedidoT || {};
    S.pedidoT[u] = Date.now();
    // Início ORIGINAL do dono (o "pula com 40 s" conta desde o 1º pedido, o refazer não reinicia).
    S.pedidoT0 = S.pedidoT0 || {};
    if (!S.pedidoT0[u]) S.pedidoT0[u] = S.pedidoT[u];
    var meu = SESSAO, it = S.item;
    pedir('dono', 'i=' + S.item + '&u=' + u);
    S.tmr = S.tmr || {};
    S.tmr[u] = setTimeout(function () {
      if (SESSAO === meu && S.item === it && S.pedido[u] === id) {
        falhouDono(u, 'timeout');
      }
    }, 120000);
  }
  // v8.4.3: erro que não é 429 (rede, 5xx, sem resposta) NÃO marca o dono como ruim: ele sai do
  // cache e volta a ser tentado. Depois de 3 falhas seguidas a busca para, avisa e tenta em 90 s.
  function falhouDono(u, motivo) {
    soltarPedido(u);
    if (S.pedidoT0) delete S.pedidoT0[u];
    if (S.refeito) delete S.refeito[u];
    delete DET[chaveDet(u)];
    S.motivoRede = motivo || 'timeout';
    S.falhas = (S.falhas || 0) + 1;
    if (S.falhas >= 3) { S.pausa = true; S.avisoRede = true; agendarRetomada(); }
    desenhar();
    garantir();
  }
  // Dono sem o inventário (falha, bloqueio, sem resposta): mostra a versão UPGRADE (só com os seus
  // itens); se nem o upgrade existe, a trade é "vazio" e o dono é pulado.
  function detUpgrade() {
    return { info: null, inv: null, falhaInv: true, erro: S.ultErro || null, trade: tradeBase() };
  }
  function pedirAvatares() {
    var ids = [];
    for (var k = S.pos; k < S.pos + 4 && k < S.fila.length; k++) {
      var u = S.fila[k];
      if (u && !AV[u] && !AVPED[u]) { ids.push(u); AVPED[u] = 1; }
      var dm = u && detDe(u);
      if (dm && dm.trade) { try { pedirMiniTrade(dm.trade); } catch (e) { S.ultErro = 'miniaturas: ' + (e && e.message || e); } }
    }
    if (ids.length) pedir('avatar', 'ids=' + ids.join(','));
  }
  function pedirMiniTrade(t) {
    if (!t || !t.dou) return;
    var ids = [];
    t.dou.concat(t.rec).forEach(function (x) { if (!THUMBS[x.id]) ids.push(x.id); });
    pedirMini(ids);
  }

  // v8.5.2: toda exceção da página vira aviso na tela (S.ultErro + linha de diagnóstico), nunca silêncio.
  function erroPagina(onde, e) {
    var m = onde + ': ' + (e && e.message || e);
    try { S.ultErro = m; } catch (x) {}
    try { desenhar(); } catch (x) {}
  }
  window.receberSpam = function (r) {
    try { receberInterno(r); } catch (e) { erroPagina('resposta', e); }
  };
  function receberInterno(r) {
    if (!r || !r.a) return;
    if (r.a === 'avatar') {
      for (var u in r.mapa || {}) AV[u] = r.mapa[u];
      if (S.tela >= 2) desenhar();
      return;
    }
    if (Number(r.q) !== SESSAO || S.tela === 0) return;
    if (r.a === 'pagina') {
      if (r.erro) {
        if (r.parou) marcarPausa(r); else S.erro = r.erro;
        desenhar();
        return;
      }
      S.donos = r.donos || [];
      S.an = r.an || {};
      montarFila();
      S.tela = S.fila.length ? 2 : 4;
      if (S.tela === 4) apagarFilaSalva();
      // Sem downgrade possível o 1º dono já está pronto: pula os reprovados antes de desenhar.
      else if (!pularRuins()) encerrar();
      desenhar();
      if (S.tela === 2) { garantir(); pedirAvatares(); }
      return;
    }
    if (r.a === 'dono') {
      soltarPedido(r.u);
      if (S.pedidoT0) delete S.pedidoT0[r.u];
      if (S.refeito) delete S.refeito[r.u];
      S.tProg = Date.now();
      if (r.parou) {
        marcarPausa(r);
        desenhar();
        return;
      }
      // Exceção no Scriptable: nunca fica "em voo"; o dono segue com a trade de upgrade (ou é
      // pulado se nem o upgrade existe), com o motivo no diagnóstico.
      if (r.excecao) {
        S.ultErro = r.erro || 'erro no Scriptable';
        DET[S.item + '|' + r.u] = detUpgrade();
        aposDet(r.u);
        return;
      }
      // Rede caída/5xx: tenta de novo (3 falhas seguidas pausam). 4xx/inventário privado: upgrade.
      if (!r.inv && r.rede) { falhouDono(r.u, r.erro || 'sem resposta'); return; }
      S.falhas = 0;
      var det = { info: null, inv: r.inv || null, falhaInv: !!r.falhaInv, erro: r.erro || null };
      if (!det.inv && r.erro) S.ultErro = r.erro;
      try { det.trade = resolverTrade(det); } catch (e) { det.falha = true; det.erro = 'montar trade: ' + (e && e.message || e); S.ultErro = det.erro; }
      DET[S.item + '|' + r.u] = det;
      try { pedirMiniTrade(det.trade); } catch (e) { S.ultErro = 'miniaturas: ' + (e && e.message || e); }
      aposDet(r.u);
      return;
    }
  }

  // ---------- Vigia (v8.5.2) ----------
  // O vigia (a cada 3 s) pula o dono parado há 90 s (sem refazer, por causa do ritmo).
  // Contagem regressiva do bloqueio (1 s), sem redesenhar a tela.
  setInterval(function () {
    try {
      var cd = raiz.querySelector('#sp-cd');
      if (cd) cd.textContent = faltaTxt();
    } catch (e) {}
  }, 1000);
  function vigiar() {
    if (S.tela === 0) return;
    var agora = Date.now();
    if (S.tela === 1 && !S.erro && !S.pausa && agora - (S.tAbriu || agora) > 60000) {
      S.erro = 'sem resposta do Scriptable (60 s)';
      S.ultErro = S.erro;
      desenhar();
      return;
    }
    if ((S.tela === 2 || S.tela === 3) && !S.pausa) {
      var desl = S.tela === 3 ? 1 : 0;
      var atual = S.fila[S.pos + desl];
      var t0 = atual && S.pedidoT && S.pedidoT[atual];
      var tIni = atual && S.pedidoT0 && S.pedidoT0[atual];
      if (atual && !pronto(atual)) {
        if (!S.pedido[atual]) { garantir(); }
        else if (tIni && agora - tIni > 90000) {
          // v8.5.3: com o ritmo global (3 s por pedido) não refaz pedido (duplicaria o tráfego);
          // só pula o dono parado há 90 s e mostra o motivo.
          S.ultErro = 'sem resposta em 90 s: ' + (dono(atual).n || atual);
          soltarPedido(atual);
          DET[chaveDet(atual)] = detUpgrade();
          aposDet(atual);
          return;
        }
      } else if (S.tela === 2 && !Object.keys(S.pedido).length) {
        garantir();
      }
    }
  }
  setInterval(function () { try { vigiar(); } catch (e) { erroPagina('vigia', e); } }, 3000);

  // v8.6.0: dono sem trade boa nunca vira cartão: o app passa sozinho para o próximo. ("Parado",
  // hold e "já mandei" já saíram da fila em montarFila, sem pedido.)
  function ruim(det, u) {
    if (det.falha) return true;
    if (det.trade && det.trade.vazio) return true;
    return false;
  }
  function pularRuins() {
    while (S.fila[S.pos]) {
      var d = detDe(S.fila[S.pos]);
      if (!d) break;
      if (!ruim(d, S.fila[S.pos])) break;
      S.pos++;
      S.nAuto++;
    }
    return !!S.fila[S.pos];
  }
  // v8.4.3: fim da fila (pularRuins devolveu false): guarda quantos achou e limpa.
  function encerrar() {
    S.achou = achados();
    S.tela = 4;
    S.fila = [];
    S.pos = 0;
  }
  function aposDet(u) {
    var p0 = S.pos, t0 = S.tela;
    if (S.tela === 2 && !pularRuins()) encerrar();
    // Redesenha só se o que está na tela mudou; senão só atualiza o contador (busca por trás).
    var k = S.fila.indexOf(u);
    var perto = k < 0 || k <= S.pos + 2 || S.pos !== p0 || S.tela !== t0 || S.tela === 4;
    if (perto) desenhar(); else atualizarContador();
    if (S.tela === 2 || S.tela === 3) { garantir(); pedirAvatares(); }
  }

  // ---------- Telas ----------
  // v8.8.0: do ponto de vista dele ("ganho 9%" no downgrade, "pago 2,1%" no upgrade).
  function pctTxt(t) { return t.tipo === 'down' ? 'ganho ' + dec1(t.pct) + '%' : 'pago ' + dec1(t.paga) + '%'; }
  // v8.29 (protótipo Mosaico): Dou | Recebo em blocos com fotos grandes, seta no meio e o ganho num bloco cheio embaixo.
  function ladoTrade(quem, total, lista, rbx, rec) {
    var n = Math.min(lista.length, 4);
    var h = '<div class="sp-lado' + (rec ? ' rec' : '') + '"><span class="sp-quem">' + quem + ' <b>' + num(total) + '</b></span>' +
      '<div class="sp-fts n' + n + '">' + lista.map(function (x) { return imagem(x.id, 'sp-ft'); }).join('') + '</div>' +
      '<div class="sp-nms">' + esc(lista.map(function (x) { return itemDe(x.id).nome; }).join(' + ')) + '</div>';
    if (lista.length === 1 && itemDe(lista[0].id).value > 0) h += '<div class="sp-vl">value ' + num(itemDe(lista[0].id).value) + '</div>';
    if (rbx) h += '<span class="sp-rbx">+ ' + window.TH_RBX + ' ' + num(rbx.r) + '</span>';
    return h + '</div>';
  }
  function tradeGrade(t) {
    return '<div class="sp-trd">' + ladoTrade('Dou', t.td, t.dou, t.rbx, false) + ladoTrade('Recebo', t.tr, t.rec, null, true) +
      '<span class="sp-seta" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M5 12h14M13 6l6 6-6 6"/></svg></span>' +
      // Sempre verde: a fila só traz trade que vale a pena (upgrade pagando de 1% a 5%).
      '<div class="sp-gan"><small>' + (t.tipo === 'down' ? 'Seu downgrade' : 'Seu upgrade') + '</small><b class="sp-gx">' + esc(pctTxt(t)) + '</b></div></div>';
  }
  function notaRobux(t) {
    if (!t.rbx) return '';
    var txt = t.tipo === 'down'
      ? 'Com o add, sua vantagem fica <b>+' + dec1(t.rbx.com) + '%</b>.'
      : 'Com o add, você paga <b>' + dec1(t.rbx.com) + '%</b>.';
    return '<div class="sp-nota sp-nrb"><span class="sp-ic l">' + window.TH_RBX + '</span><span>' + txt + ' Ele recebe ' + num(t.rbx.ele) + ' dos ' + num(t.rbx.r) + ' ' + window.TH_RBX + '.</span></div>';
  }
  function resumoTrade(t) {
    var nomes = function (l) { return l.map(function (x) { return itemDe(x.id).nome; }).join(' + '); };
    return nomes(t.dou) + (t.rbx ? ' + ' + num(t.rbx.r) + ' Robux' : '') + ' por ' + nomes(t.rec);
  }
  function tagsDe(u) {
    var a = S.an[u], an = a ? a.n : 0, t = [];
    if (a && a.of) t.push('oferece este item');
    t.push(an === 0 ? '0 anúncios' : an + (an === 1 ? ' anúncio' : ' anúncios'));
    return t;
  }
  function tagsHtml(u) {
    return '<div class="sp-tags">' + tagsDe(u).map(function (g) { return '<span class="sp-tag' + (g === 'oferece este item' ? ' of' : '') + '">' + esc(g) + '</span>'; }).join('') + '</div>';
  }
  function pausaHtml() {
    if (S.avisoRede) {
      return '<div class="sp-pc"><div class="sp-gx sp-tit">Sem resposta da rede</div>' +
        '<p class="sp-msg cola">Vários pedidos falharam seguidos. Tento de novo em 90 s. A fila não se perde.</p></div>' +
        '<button type="button" class="btn sp-btn" data-sp="tentar">Tentar de novo</button>';
    }
    if (S.bloq && S.bloq.ate > Date.now()) {
      return '<div class="sp-pc"><div class="sp-gx sp-tit">Rolimon\'s bloqueou</div>' +
        // Sem botão: durante o bloqueio nenhum pedido sai, e a volta é sozinha.
        '<p class="sp-msg cola">Foram pedidos demais. Continuo sozinho em <b id="sp-cd">' + esc(faltaTxt()) + '</b>. A fila não se perde.</p></div>';
    }
    return '<div class="sp-pc"><div class="sp-gx sp-tit">Rolimon\'s pediu uma pausa</div>' +
      '<p class="sp-msg cola">Tente de novo em alguns minutos. A fila não se perde.</p></div>' +
      '<button type="button" class="btn sp-btn" data-sp="tentar">Tentar de novo</button>';
  }

  function topoBase(comFoto) {
    // v8.8.0: só o nome do item (o voltar ficou embaixo, fixo). v8.29: na fila, a foto pequena do item antes do nome.
    return '<div class="sp-top">' + (comFoto ? imagem(S.item, 'sp-ti') : '') + '<b class="sp-nome">' + esc(itemDe(S.item).nome) + '</b>';
  }
  var ESQUELETOS = '<div class="sp-pc sp-esq sp-esq1"></div><div class="sp-pc sp-esq sp-esq2"></div>';
  function telaCarregando() {
    var it = itemDe(S.item);
    var h = topoBase() + '</div><div class="sp-it">' + imagem(S.item, 'sp-img') + '<div class="sp-cx"><div class="sp-gx sp-tit2">' + esc(it.nome) + '</div>' +
      '<div class="sp-k em">Value ' + (it.value ? num(it.value) : 'sem value') + ' · RAP ' + num(it.rap) + '</div></div></div>';
    if (S.pausa) return h + pausaHtml();
    if (S.erro) return h + '<p class="sp-msg">Não consegui ler os donos deste item. Toque em Tentar de novo.</p><button type="button" class="btn sp-btn" data-sp="tentar">Tentar de novo</button>';
    return h + '<p class="sp-msg cen" aria-live="polite">Lendo os donos do item…</p>' + ESQUELETOS;
  }

  function progresso() {
    // Fila grande: no máximo 40 pedaços, em proporção (antes o pedaço da vez sumia depois do 60º).
    var total = Math.max(S.fila.length, 1), n = Math.min(total, 40), h = '<div class="sp-prog">';
    var ate = Math.floor((S.tela === 3 ? S.pos + 1 : S.pos) * n / total);
    for (var k = 0; k < n; k++) h += '<span class="' + (k < ate ? 'f' : (k === ate ? 'a' : '')) + '"></span>';
    return h + '</div>';
  }
  function topoFila() {
    return topoBase(true) + '<span class="sp-n">' + Math.min(S.base + S.pos + 1, S.base + Math.max(S.fila.length, 1)) + ' <i>de ' + (S.base + S.fila.length) + '</i></span></div>';
  }
  function fotoDono(u, cls) {
    return AV[u] ? '<img class="' + cls + '" src="' + esc(AV[u]) + '" alt="Skin de ' + esc(dono(u).n) + '">' : '<span class="' + cls + '" aria-hidden="true"></span>';
  }

  // Fim da fila (ou nenhum dono livre): explica o que ficou de fora.
  function telaFim() {
    var h = topoBase() + '</div>';
    // Nada seu fecha trade por este item: nem chegou a procurar os donos (abrirFila).
    if (S.semTrade) {
      return h + '<div class="sp-pc"><div class="sp-gx sp-tit2">' + (S.plano.semItens ? 'Você não tem item livre' : 'Seus itens não fecham trade por este') + '</div>' +
        '<p class="sp-msg cola">' + (S.plano.semItens ? 'Tudo que você tem está em hold, sem preço ou ainda não carregou. Quando um item liberar, tente de novo.'
          : 'Nenhum item seu serve para downgrade, e nenhuma soma deles chega a 1% a 5% acima dele. Tente um item de outro valor.') + '</p></div>';
    }
    var vazio = !S.donos.length;
    var meta = FILTROS.alvoAprovados;
    var titulo = vazio ? 'Nenhum dono Premium' : (S.achou ? 'Fim da busca' : (S.nAuto ? 'Nenhum dono com trade boa agora' : (S.base ? 'Fila terminada' : 'Nenhum dono livre agora')));
    var curto = vazio ? 'A página do item não listou donos Premium.' : (S.achou
      ? 'Achei ' + S.achou + ' de ' + meta + ' com trade boa. Conferi os donos que pegaram o item há até ' + FILTROS.recenteDias + ' dias.'
      : (S.nAuto ? 'Conferi os donos que pegaram o item há até ' + FILTROS.recenteDias + ' dias.'
        : (S.base ? 'Você passou por todos os donos da fila.' : 'Ninguém pegou o item nos últimos ' + FILTROS.recenteDias + ' dias, ou estão em hold ou já receberam sua trade.')));
    var lis = '';
    if (S.nEnv) lis += '<li><b>' + S.nEnv + '</b> ' + (S.nEnv === 1 ? 'já recebeu' : 'já receberam') + ' sua trade (marca de ' + (PS.dias || 4) + ' dias)</li>';
    if (S.hold.length) lis += '<li><b>' + S.hold.length + '</b> em hold (o primeiro ' + esc(liberaTxt(S.hold[0].b + HOLD_DIAS * DIA)) + ')</li>';
    if (S.nParado) lis += '<li><b>' + S.nParado + '</b> ' + (S.nParado === 1 ? 'parado' : 'parados') + ' (sem mexer no item há mais de ' + FILTROS.ativoDias + ' dias e sem anúncio)</li>';
    h += '<div class="sp-pc"><div class="sp-gx sp-tit2">' + titulo + '</div><p class="sp-msg cola">' + curto + ' Volte mais tarde.</p>' +
      (lis ? '<ul class="sp-fora">' + lis + '</ul>' : '') + '</div>';
    if (S.base) h += '<button type="button" class="btn sec sp-btn" data-sp="recomecar">Recomeçar a fila</button>';
    return h;
  }

  function cartaoTrade(u, det) {
    var t = det.trade;
    if (det.falha) {
      return '<div class="sp-pc"><div class="sp-gx sp-tit">Não consegui conferir este dono</div><p class="sp-msg cola">Toque em Tentar de novo.</p>' +
        '<button type="button" class="btn sec sp-btn" data-sp="refazer">Tentar de novo</button></div>';
    }
    if (t.vazio) {
      return '<div class="sp-pc"><div class="sp-gx sp-tit">Sem trade boa com este dono</div><p class="sp-msg cola">' +
        (S.plano.semItens ? 'Você não tem item livre (fora do hold) para montar a trade.' : 'Não fecha um downgrade com o inventário dele nem um upgrade com seus itens livres.') +
        (det.falhaInv ? ' (Não consegui ler o inventário dele.)' : '') + '</p></div>';
    }
    if (t.livre) {
      return '<div class="sp-pc"><div class="sp-gx sp-tit">Item sem value</div><p class="sp-msg cola">Não dá para sugerir a trade. Abra e monte na mão.</p></div>';
    }
    return '<div class="sp-pc sp-trc">' + tradeGrade(t) + notaRobux(t) +
      (det.falhaInv && t.tipo === 'up' && S.plano.precisaInv ? '<div class="sp-nota">Não consegui ler o inventário dele; este é o upgrade.</div>' : '') + '</div>';
  }

  function telaDono() {
    var u = S.fila[S.pos];
    if (!u) return telaFim();
    var d = dono(u), det = detDe(u);
    // Enquanto o inventário do dono da vez não chegou (só quando há downgrade possível), um indicador simples.
    if (!det) {
      return topoBase() + '</div>' + (S.pausa ? pausaHtml() : '<p class="sp-msg cen" aria-live="polite">Procurando dono com trade… <span id="sp-ach">' + achTxt() + '</span></p>' + ESQUELETOS);
    }
    var h = topoFila() + progresso();
    h += '<div class="sp-msg sp-achl"><span id="sp-ach">' + achTxt() + '</span>' +
      (S.base ? ' <button type="button" class="sp-x" data-sp="recomecar">Recomeçar</button>' : '') + '</div>';
    var podeAbrir = !det.falha && !!det.trade && !det.trade.vazio;
    h += cartaoTrade(u, det);
    if (S.pausa) h += pausaHtml();
    h += '<div class="sp-pc sp-dono">' + fotoDono(u, 'sp-skin') + '<div class="sp-cx">' +
      '<div class="sp-gx sp-u">' + esc(d.n || u) + '</div>' +
      '<div class="sp-k em">' + esc(temHa(d.b)) + '</div>' +
      tagsHtml(u) + '</div></div>';
    h += '<div class="sp-botoes"><button type="button" class="btn sec sp-btn" data-sp="pular">Pular</button><button type="button" class="btn sp-btn" data-sp="abrir"' + (podeAbrir ? '' : ' disabled') + '>Abrir trade</button></div>' +
      '<p class="sp-msg cen">Pular tira o dono da fila por ' + (PS.filaDias || 3) + ' dias</p>';
    return h;
  }

  function telaDepois() {
    var u = S.depois;
    var d = dono(u), det = detDe(u);
    var h = topoBase() + '</div>';
    h += '<div class="sp-pc sp-prox sp-apagada"><span class="sp-av">' + (AV[u] ? '<img src="' + esc(AV[u]) + '" alt="">' : '') + '</span><div class="sp-cx"><div class="sp-v">' + esc(d.n || u) + '</div>' +
      '<div class="sp-k">' + esc(det && det.trade && det.trade.dou ? resumoTrade(det.trade) : 'Trade aberta') + '</div></div></div>';
    h += '<div class="sp-pc sp-feito"><span class="sp-ok">' + ICONES.certo + '</span><div><b>Aberta' + (det && det.trade && det.trade.dou ? ' · colinha copiada' : '') + '.</b> Fica marcada por ' + (PS.dias || 4) + ' dias e sai da fila. Não chegou a mandar? Toque em <b>Não mandei</b>.</div></div>';
    // v8.5.0: "A seguir" mostra só donos já conferidos e aprovados (nada de "conferindo…").
    var prox = [];
    for (var q = S.pos + 1; q < S.fila.length && prox.length < 2; q++) {
      var dq = detDe(S.fila[q]);
      if (dq && !ruim(dq, S.fila[q])) prox.push(S.fila[q]);
    }
    if (prox.length) {
      h += '<div class="sp-sec"><b>A seguir</b></div>';
      prox.forEach(function (p) {
        var dp = dono(p);
        h += '<div class="sp-pc sp-prox"><span class="sp-av">' + (AV[p] ? '<img src="' + esc(AV[p]) + '" alt="">' : '') + '</span><div class="sp-cx"><div class="sp-v">' + esc(dp.n || p) + '</div>' +
          '<div class="sp-k">' + esc(temHa(dp.b)) + '</div>' + tagsHtml(p) + '</div></div>';
      });
    }
    if (S.pausa) h += pausaHtml();
    h += '<p class="sp-msg cen"><span id="sp-ach">' + achTxt() + '</span></p>';
    h += '<div class="sp-botoes"><button type="button" class="btn sec sp-btn" data-sp="desfazer">Não mandei</button><button type="button" class="btn sp-btn" data-sp="proximo">Mandei, próximo</button></div>';
    return h;
  }

  function desenhar() {
    if (S.tela === 0) return;
    try {
      var h = S.tela === 1 ? telaCarregando() : (S.tela === 2 ? telaDono() : (S.tela === 3 ? telaDepois() : telaFim()));
      raiz.innerHTML = h;
    } catch (e) {
      S.ultErro = 'tela: ' + (e && e.message || e);
      raiz.innerHTML = '<p class="sp-msg">Não consegui mostrar esta tela. Feche e abra o Caçar donos de novo.</p>';
    }
  }

  // ---------- Ações ----------
  function vistosLista() { return Object.keys(S.vistos); }
  function salvarFila() {
    var v = vistosLista();
    FILAS[S.item] = { em: Date.now(), vistos: v, total: S.base + S.fila.length };
    pedir('fila', 'i=' + S.item + '&n=' + (S.base + S.fila.length) + '&v=' + v.slice(-300).join(','));
  }
  function apagarFilaSalva() {
    delete FILAS[S.item];
    pedir('fila', 'i=' + S.item + '&fim=1');
  }
  function rolarTopo() { try { tela.scrollTop = 0; } catch (e) {} }
  function abrirFila(id) {
    SESSAO++;
    var vistos = {};
    if (FILAS[id]) FILAS[id].vistos.forEach(function (u) { vistos[u] = 1; });
    S = novoEstado();
    S.item = String(id);
    S.vistos = vistos;
    S.tela = 1;
    S.tAbriu = Date.now();
    DET = {};
    try { S.plano = planejar(S.item); } catch (e) { S.plano = { vL: 0, cand: [], up: null, precisaInv: false, semPreco: true, semItens: false }; }
    tela.classList.remove('oculto');
    document.documentElement.classList.add('sp-aberta');
    // Sem upgrade nem downgrade possível com os seus itens, nenhum dono serviria: explica
    // na hora, sem pedir a página do item (~850 KB).
    S.semTrade = !S.plano.semPreco && !S.plano.up && !S.plano.cand.length;
    if (S.semTrade) S.tela = 4;
    desenhar();
    rolarTopo();
    pedirMini([S.item].filter(function (x) { return !THUMBS[x]; }));
    if (S.semTrade) return;
    pedir('pagina', 'i=' + S.item);
  }
  function sair() {
    SESSAO++;
    S = novoEstado();
    tela.classList.add('oculto');
    document.documentElement.classList.remove('sp-aberta');
  }
  function avancar() {
    var u = S.fila[S.pos];
    if (u) S.vistos[u] = 1;
    S.pos++;
    salvarFila();
    if (!pularRuins()) {
      S.achou = achados();
      S.tela = 4;
      S.base = S.base + S.fila.length;
      S.fila = [];
      S.pos = 0;
      apagarFilaSalva();
      desenhar();
      rolarTopo();
      return;
    }
    S.tela = 2;
    desenhar();
    pedirAvatares();
    garantir();
    rolarTopo();
  }
  // "Dou: A + 500 Robux · Recebo: B + C · ganho 9,8%" (como nos Anúncios). Sem trade montada, nada.
  function colinha(t) {
    if (!t || !t.dou) return '';
    function nomes(l) { return l.map(function (x) { return itemDe(x.id).nome; }).join(' + '); }
    return 'Dou: ' + nomes(t.dou) + (t.rbx ? ' + ' + num(t.rbx.r) + ' Robux' : '') + ' · Recebo: ' + nomes(t.rec) + ' · ' + pctTxt(t);
  }
  function abrirTrade() {
    var u = S.fila[S.pos];
    var det = u && detDe(u);
    if (!u || !det || det.falha || !det.trade || det.trade.vazio) return;
    var chave = 'spam|' + u + '|' + S.item;
    ENV[u + '|' + S.item] = Date.now();
    S.depois = u;
    S.tela = 3;
    desenhar();
    var f = document.createElement('iframe');
    f.style.display = 'none';
    // A colinha (o que dar e receber) vai junto; o painel.js copia antes de abrir o Roblox.
    var cola = colinha(det.trade);
    f.src = P.ponte + 'abrirtrade?u=' + encodeURIComponent(u) + '&k=' + encodeURIComponent(chave) +
      (cola ? '&c=' + encodeURIComponent(cola) : '') + '&t=' + Date.now();
    document.body.appendChild(f);
    setTimeout(function () { if (f.parentNode) f.parentNode.removeChild(f); }, 5000);
    pedirAvatares();
    garantir();
    rolarTopo();
  }
  function desfazer() {
    var u = S.depois;
    if (!u) return;
    delete ENV[u + '|' + S.item];
    var f = document.createElement('iframe');
    f.style.display = 'none';
    f.src = P.ponte + 'desmarcartrade?k=' + encodeURIComponent('spam|' + u + '|' + S.item) + '&t=' + Date.now();
    document.body.appendChild(f);
    setTimeout(function () { if (f.parentNode) f.parentNode.removeChild(f); }, 5000);
    S.tela = 2;
    desenhar();
  }
  function recomecar() {
    var item = S.item;
    delete FILAS[item];
    pedir('fila', 'i=' + item + '&fim=1');
    S.vistos = {};
    S.pausa = false;
    S.nAuto = 0;
    S.achou = 0;
    montarFila();
    S.tela = S.fila.length ? 2 : 4;
    if (S.tela === 2 && !pularRuins()) encerrar();
    desenhar();
    rolarTopo();
    if (S.tela === 2) { garantir(); pedirAvatares(); }
  }
  function tentar() {
    if (S.retomar) { clearTimeout(S.retomar); S.retomar = 0; }
    S.pausa = false;
    S.avisoRede = false;
    S.falhas = 0;
    S.erro = null;
    S.tAbriu = Date.now();
    if (S.tela === 1) {
      desenhar();
      pedir('pagina', 'i=' + S.item + '&forcar=1');
      return;
    }
    desenhar();
    garantir();
  }
  function refazer() {
    var u = S.fila[S.pos];
    if (!u) return;
    delete DET[chaveDet(u)];
    soltarPedido(u);
    if (S.pedidoT0) delete S.pedidoT0[u];
    if (S.refeito) delete S.refeito[u];
    desenhar();
    garantir();
  }

  tela.addEventListener('click', function (ev) {
    try { cliqueTela(ev); } catch (e) { erroPagina('clique', e); }
  });
  var MUDO = 0;
  function cliqueTela(ev) {
    var el = ev.target;
    while (el && el !== tela && !(el.getAttribute && el.getAttribute('data-sp'))) el = el.parentNode;
    if (!el || el === tela) return;
    var a = el.getAttribute('data-sp');
    if (a === 'sair') { sair(); return; }
    // Toque duplo: a tela acabou de trocar e o 2º toque cairia em outro botão.
    if (Date.now() < MUDO) return;
    MUDO = Date.now() + 450;
    if (a === 'pular') { if (S.tela === 2) avancar(); }
    else if (a === 'abrir') { if (S.tela === 2) abrirTrade(); }
    else if (a === 'proximo') { if (S.tela === 3) avancar(); }
    else if (a === 'desfazer') { if (S.tela === 3) desfazer(); }
    else if (a === 'recomecar') recomecar();
    else if (a === 'tentar') tentar();
    else if (a === 'refazer') refazer();
  }

  var antes = window.thAoReceberMiniaturas;
  window.thAoReceberMiniaturas = function () {
    if (antes) { try { antes(); } catch (e) {} }
    if (S.tela > 0) desenhar();
  };
  // Usado pelo botão "Caçar donos" da tela do item (cartao.js).
  window.thCacar = function (id) {
    if (!id || !/^\d+$/.test(String(id))) return;
    try { abrirFila(String(id)); } catch (e) { erroPagina('abrir', e); }
  };

  // ---------- Perfil: cartão "Robux para trade" ----------
  function rbHtml() {
    if (RB_EDITA) {
      return '<span class="sp-ic l">' + window.TH_RBX + '</span><div class="rb-t"><input id="rb-in" type="text" inputmode="numeric" value="' + (ROBUX || '') + '" placeholder="Robux para trade" aria-label="Robux para trade" autocomplete="off"></div>' +
        '<button type="button" class="btn sec" data-rb="cancelar">Cancelar</button><button type="button" class="btn" data-rb="salvar">Salvar</button>';
    }
    return '<span class="sp-ic l">' + window.TH_RBX + '</span><div class="rb-t"><div class="sp-k">Robux para trade</div><div class="rb-n">' + num(ROBUX) + '</div></div><button type="button" class="btn sec" data-rb="editar" aria-label="Editar Robux">' + ICONES.lapis + '</button>';
  }
  function garantirRobux() {
    try {
      var ref = document.querySelector('#inv-1 .faixa.pf');
      if (!ref || !ref.parentNode) return;
      var el = document.getElementById('rb-card');
      if (el) return;
      el = document.createElement('div');
      el.id = 'rb-card';
      el.className = 'sp-pc rb-card';
      el.innerHTML = rbHtml();
      // v8.18: a linha "Resumo" (resumo.js) fica entre o cartão do avatar e este.
      var rsl = document.getElementById('rs-linha');
      if (rsl && rsl.parentNode === ref.parentNode) ref = rsl;
      ref.parentNode.insertBefore(el, ref.nextSibling);
      el.addEventListener('click', function (ev) {
        var b = ev.target;
        while (b && b !== el && !(b.getAttribute && b.getAttribute('data-rb'))) b = b.parentNode;
        if (!b || b === el) return;
        var k = b.getAttribute('data-rb');
        if (k === 'editar') { RB_EDITA = true; el.innerHTML = rbHtml(); var i = document.getElementById('rb-in'); if (i) i.focus(); }
        else if (k === 'cancelar') { RB_EDITA = false; el.innerHTML = rbHtml(); }
        else if (k === 'salvar') {
          var inp = document.getElementById('rb-in');
          var n = Math.floor(Number(String(inp ? inp.value : '').replace(/\D/g, '')));
          ROBUX = n > 0 && n < 1e9 ? n : 0;
          RB_EDITA = false;
          el.innerHTML = rbHtml();
          pedir('robux', 'v=' + ROBUX);
          // v8.24: a aba Plano refaz as trocas com Robux.
          window.thSaldoRobux = ROBUX;
          if (window.thAnunciosSaldo) window.thAnunciosSaldo();
          if (window.thPlanoMudou) window.thPlanoMudou();
        }
      });
    } catch (e) {}
  }
  var espera = null;
  function depois() {
    clearTimeout(espera);
    espera = setTimeout(garantirRobux, 200);
  }
  try {
    var alvoInv = document.getElementById('inv-1');
    if (alvoInv && window.MutationObserver) new MutationObserver(depois).observe(alvoInv, { childList: true });
  } catch (e) {}
  garantirRobux();
}

// <script> da fila (depois do script do avaliador).
// estado = paraPagina(); meuValue = value total do Perfil.
function script(cfg, meuId, meuValue, estado) {
  const PS = Object.assign({}, estado || { enviados: {}, filas: {}, dias: 4, robux: 0 });
  PS.meuId = meuId == null ? '' : String(meuId);
  PS.meuValue = Number(meuValue) || 0;
  return (
    '<script>\n' +
    'if (typeof TH_D !== "undefined" && document.getElementById("sp-raiz")) { try { (' + paginaSpam.toString() + ')(TH_D, TH_P, ' + avaliador.serializar(PS) + '); } catch (e) { var spMsg = String(e && e.message || e); window.thCacar = function () { alert("Erro ao iniciar o Sniper: " + spMsg); }; } }\n' +
    '</script>'
  );
}

module.exports = {
  tela, css, script, paraPagina, responder, lerQuery,
  marcarEnviado, desmarcarEnviado, ehChaveSpam,
};
